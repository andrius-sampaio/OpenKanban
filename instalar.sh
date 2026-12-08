#!/usr/bin/env bash
# Instalador do OpenKanban: prepara dependências, cria o executável e o atalho com ícone.
set -e
cd "$(dirname "$0")"
APP_DIR="$(pwd)"
APP_NAME="OpenKanban"

say() { echo "[OpenKanban] $*"; }
fail() {
  if [ "${OPENKANBAN_SILENT:-0}" != "1" ] && command -v zenity >/dev/null 2>&1; then
    zenity --error --title="OpenKanban" --text="$1" || true
  fi
  echo "ERRO: $1" >&2
  exit 1
}

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  fail "Node.js/npm não encontrado. Instale o Node 20+ e tente novamente."
fi

if [ ! -d node_modules ]; then
  say "Instalando dependências do app..."
  npm install || fail "Falha ao instalar dependências do app."
fi

if [ ! -d server/node_modules ]; then
  say "Instalando dependências do servidor..."
  npm --prefix server install || fail "Falha ao instalar dependências do servidor."
fi

say "Compilando o aplicativo..."
npm run build || fail "Falha ao compilar o aplicativo."

# Executável de linha de comando / duplo clique (wrapper do launcher)
say "Criando executável $APP_NAME..."
cat > "$APP_DIR/OpenKanban" <<'EOS'
#!/usr/bin/env bash
exec "$(cd "$(dirname "$0")" && pwd)/start.sh" "$@"
EOS
chmod +x "$APP_DIR/OpenKanban"

# Atalhos com ícone SVG
say "Criando atalhos com ícone..."
ENTRY="[Desktop Entry]
Type=Application
Name=$APP_NAME
Comment=Quadro Kanban pessoal, local e privado
Exec=$APP_DIR/OpenKanban
Path=$APP_DIR
Icon=$APP_DIR/public/kanban.svg
Terminal=false
Categories=Office;ProjectManagement;
StartupNotify=true"

APPS_DIR="$HOME/.local/share/applications"
DESKTOP_DIR="$(xdg-user-dir DESKTOP 2>/dev/null || echo "$HOME/Desktop")"
mkdir -p "$APPS_DIR" "$DESKTOP_DIR"

printf '%s\n' "$ENTRY" > "$APPS_DIR/openkanban.desktop"
printf '%s\n' "$ENTRY" > "$DESKTOP_DIR/OpenKanban.desktop"
printf '%s\n' "$ENTRY" > "$APP_DIR/OpenKanban.desktop"
chmod +x "$APPS_DIR/openkanban.desktop" "$DESKTOP_DIR/OpenKanban.desktop" "$APP_DIR/OpenKanban.desktop"

for f in "$APPS_DIR/openkanban.desktop" "$DESKTOP_DIR/OpenKanban.desktop" "$APP_DIR/OpenKanban.desktop"; do
  if command -v gio >/dev/null 2>&1; then
    gio set "$f" metadata::trusted true 2>/dev/null || true
  fi
done

if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$APPS_DIR" >/dev/null 2>&1 || true
fi

# Atalho opcional no PATH do usuário
mkdir -p "$HOME/bin"
ln -sf "$APP_DIR/OpenKanban" "$HOME/bin/openkanban"

say "Instalação concluída."
say "Atalho criado no menu de aplicativos e na Área de Trabalho."
say "Execute pelo ícone '$APP_NAME' ou pelo comando: openkanban"

if [ "${OPENKANBAN_SILENT:-0}" != "1" ] && command -v zenity >/dev/null 2>&1; then
  zenity --info --title="OpenKanban" --text="OpenKanban instalado!\n\nUse o ícone '$APP_NAME' no menu de aplicativos ou na Área de Trabalho." || true
fi
