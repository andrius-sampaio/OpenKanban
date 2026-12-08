#!/usr/bin/env bash
# Cria um atalho "OpenKanban" no menu de aplicativos e na Área de Trabalho.
set -e
APP_DIR="$(cd "$(dirname "$0")" && pwd)"
APPS_DIR="$HOME/.local/share/applications"
DESKTOP_DIR="$(xdg-user-dir DESKTOP 2>/dev/null || echo "$HOME/Desktop")"
mkdir -p "$APPS_DIR" "$DESKTOP_DIR"

ICON="$APP_DIR/public/kanban.svg"
[ -f "$ICON" ] || ICON="$APP_DIR/dist/kanban.svg"

ENTRY="[Desktop Entry]
Type=Application
Name=OpenKanban
Comment=Quadro Kanban pessoal, local e privado
Exec=\"$APP_DIR/start.sh\"
Path=$APP_DIR
Icon=$ICON
Terminal=false
Categories=Office;ProjectManagement;
StartupNotify=true"

printf '%s\n' "$ENTRY" > "$APPS_DIR/openkanban.desktop"
chmod +x "$APPS_DIR/openkanban.desktop"
printf '%s\n' "$ENTRY" > "$DESKTOP_DIR/OpenKanban.desktop"
chmod +x "$DESKTOP_DIR/OpenKanban.desktop"

# Cópia clicável dentro da própria pasta do projeto.
printf '%s\n' "$ENTRY" > "$APP_DIR/OpenKanban.desktop"
chmod +x "$APP_DIR/OpenKanban.desktop"
if command -v gio >/dev/null 2>&1; then
  gio set "$APP_DIR/OpenKanban.desktop" metadata::trusted true 2>/dev/null || true
fi

# Atualiza o cache do menu quando disponível (sem exigir sudo).
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$APPS_DIR" >/dev/null 2>&1 || true
fi

echo "Atalho criado: $APPS_DIR/openkanban.desktop"
echo "Atalho na Área de Trabalho: $DESKTOP_DIR/OpenKanban.desktop"
