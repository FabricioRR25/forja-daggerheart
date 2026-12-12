#!/usr/bin/env bash
# Roda um roteiro de tests/ numa página, no Chrome sem janela.
# Uso: bash tests/testar.sh <página> <roteiro> [largura,altura ...]
#   página:  caminho a partir da raiz do projeto (ex.: maquete/index.html)
#   roteiro: nome de tests/<roteiro>.js, sem a extensão
#   sem tamanho: roda 1500,1000 e 520,900
# Imprime "== LxA ==" e depois o texto de #rr, para cada tamanho.
# Sai com 1 se houver FALHA, ERRO, erro de script, ou se faltar o "fim".
# Para comparar só as linhas de resultado com tests/referencia.txt:
#   bash tests/testar.sh P referencia 1500,1000 | grep -v '^== ' \
#     | diff - tests/referencia.txt
set -u

chrome="/c/Program Files/Google/Chrome/Application/chrome.exe"
aqui=$(cd "$(dirname "$0")" && pwd)
raiz=$(dirname "$aqui")
pagina=${1:-}
roteiro=${2:-}
if [ -z "$pagina" ] || [ -z "$roteiro" ]; then
  echo "uso: bash tests/testar.sh <página> <roteiro> [largura,altura ...]" >&2
  exit 2
fi
shift 2
tamanhos=("$@")
if [ ${#tamanhos[@]} -eq 0 ]; then
  tamanhos=(1500,1000 520,900)
fi
if [ ! -f "$aqui/$roteiro.js" ]; then
  echo "sem roteiro: tests/$roteiro.js" >&2
  exit 2
fi
if [ ! -f "$raiz/${pagina%%\?*}" ]; then
  echo "sem página: ${pagina%%\?*}" >&2
  exit 2
fi
case "$pagina" in
  *\?*) url="$pagina&teste=$roteiro" ;;
  *) url="$pagina?teste=$roteiro" ;;
esac

saida=$(mktemp)
perl "$aqui/servidor.pl" "$raiz" 0 > "$saida" &
servidor=$!
perfil=""
limpa() {
  kill "$servidor" 2> /dev/null
  rm -f "$saida" "$saida.dom"
  if [ -n "$perfil" ]; then
    rm -rf "$perfil" 2> /dev/null
  fi
}
trap limpa EXIT

porta=""
for _ in $(seq 1 50); do
  porta=$(sed -n 's/^porta //p' "$saida")
  if [ -n "$porta" ]; then
    break
  fi
  sleep 0.1
done
if [ -z "$porta" ]; then
  echo "o servidor não subiu" >&2
  exit 1
fi

# Lê o DOM de $1: imprime #rr e decide o código de saída.
resultado() {
  perl -CS - "$1" << 'PERL'
use strict;
use warnings;
my $dom = do { local $/; open my $f, '<:utf8', $ARGV[0] or die; <$f> };
my ($texto) = $dom =~ m{<pre id="rr">(.*?)</pre>}s;
if (!defined $texto) {
    my ($er) = $dom =~ /data-er="([^"]*)"/;
    $er //= 'nada';
    $er =~ s/&quot;/"/g; $er =~ s/&lt;/</g; $er =~ s/&gt;/>/g;
    $er =~ s/&amp;/&/g;
    print "SEM RESULTADO (não chegou ao fim). Erros: $er\n";
    exit 1;
}
$texto =~ s/\r//g;
$texto =~ s/&lt;/</g; $texto =~ s/&gt;/>/g; $texto =~ s/&quot;/"/g;
$texto =~ s/&amp;/&/g;
print "$texto\n";
my $ruim = $texto =~ /^(FALHA|ERRO|PAROU)/m
    || $texto !~ /^erros: nenhum$/m
    || $texto !~ /\nfim\z/;
exit($ruim ? 1 : 0);
PERL
}

status=0
for tam in "${tamanhos[@]}"; do
  perfil=$(mktemp -d)
  echo "== ${tam/,/x} =="
  timeout 180 "$chrome" --headless --disable-gpu --no-first-run \
    --user-data-dir="$(cygpath -w "$perfil")" \
    --window-size="$tam" --virtual-time-budget=180000 --dump-dom \
    "http://127.0.0.1:$porta/$url" > "$saida.dom" 2> /dev/null
  if ! resultado "$saida.dom"; then
    status=1
  fi
  rm -rf "$perfil" 2> /dev/null
  perfil=""
done
exit $status
