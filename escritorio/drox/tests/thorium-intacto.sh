#!/usr/bin/env bash
# Verifica que una ejecución de pruebas de Drox no modifica la carpeta de datos de Thorium.
# Solo lee fechas de modificación (no abre archivos de Thorium).
T="$APPDATA/EDRLab.ThoriumReader"
snap() { [ -d "$T" ] && find "$T" -type f -printf '%T@ %p\n' | sort | md5sum | cut -d' ' -f1 || echo "sin-carpeta"; }
before=$(snap)
"$@"; rc=$?
after=$(snap)
if [ "$before" = "$after" ]; then echo "THORIUM INTACTO ($before)"; else echo "THORIUM MODIFICADO: $before -> $after"; exit 9; fi
exit $rc
