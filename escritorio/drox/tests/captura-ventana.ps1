# Captura solo las ventanas de un proceso (PrintWindow), sin capturar el resto del escritorio.
param([int]$ProcessId, [string]$OutDir)
Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class W {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr hdc, uint f);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
}
"@
Add-Type -AssemblyName System.Drawing
$pids = @($ProcessId) + @(Get-CimInstance Win32_Process | Where-Object { $_.ParentProcessId -eq $ProcessId } | ForEach-Object { $_.ProcessId })
$found = New-Object System.Collections.ArrayList
$cb = [W+EnumProc]{ param($h, $l)
  $p = 0; [void][W]::GetWindowThreadProcessId($h, [ref]$p)
  if ($pids -contains [int]$p -and [W]::IsWindowVisible($h)) {
    $sb = New-Object System.Text.StringBuilder 256; [void][W]::GetWindowText($h, $sb, 256)
    if ($sb.Length -gt 0) { [void]$found.Add(@($h, $sb.ToString())) }
  }
  return $true }
[void][W]::EnumWindows($cb, [IntPtr]::Zero)
$i = 0
foreach ($w in $found) {
  $r = New-Object W+RECT; [void][W]::GetWindowRect($w[0], [ref]$r)
  $bw = $r.R - $r.L; $bh = $r.B - $r.T
  if ($bw -le 0 -or $bh -le 0) { continue }
  $bmp = New-Object System.Drawing.Bitmap $bw, $bh
  $g = [System.Drawing.Graphics]::FromImage($bmp); $hdc = $g.GetHdc()
  [void][W]::PrintWindow($w[0], $hdc, 2); $g.ReleaseHdc($hdc); $g.Dispose()
  $file = Join-Path $OutDir ("empaquetado-ventana-$i.png"); $bmp.Save($file); $bmp.Dispose()
  Write-Output ("VENTANA|" + $w[1] + "|" + $file); $i++
}
