# Servidor estático para os testes.
# Uso: perl tests/servidor.pl <pasta do site> [porta]
# Porta 0 (padrão) escolhe uma porta livre; a primeira linha impressa é
# "porta N".
# Quando o endereço tem ?teste=<roteiro>, o HTML sai com um coletor de
# erros e localStorage.portao = "1" no começo do <head> (menos com
# &portao=0), e com tests/base.js e tests/<roteiro>.js antes de </body>.
# Nada é gravado na pasta do site: a inserção só existe na resposta.
use strict;
use warnings;
use FindBin qw($Bin);
use IO::Select;
use IO::Socket::INET;

my ($raiz, $porta) = @ARGV;
$porta //= 0;

my %tipo = (
    html => 'text/html; charset=utf-8',
    js => 'text/javascript; charset=utf-8',
    css => 'text/css; charset=utf-8',
    webp => 'image/webp',
    svg => 'image/svg+xml',
    png => 'image/png',
    json => 'application/json; charset=utf-8',
);

my $coletor = <<'JS';
<script>window.ER=[];function _er(t){ER.push(t);document.documentElement.dataset.er=ER.join(" | ")}addEventListener("error",function(e){_er("erro de script: "+e.message+" ("+String(e.filename).split("/").pop()+":"+e.lineno+")")});addEventListener("unhandledrejection",function(e){_er("promessa rejeitada: "+(e.reason&&e.reason.message||e.reason))});JS_PORTAO</script>
JS
chomp $coletor;

sub insere_testes {
    my ($html, $roteiro, $com_portao) = @_;
    my $abre = $coletor;
    my $portao = $com_portao ? 'try{localStorage.portao="1"}catch(e){}' : '';
    $abre =~ s/JS_PORTAO/$portao/;
    $html =~ s{(<head[^>]*>)}{$1$abre}i;
    my $scripts = qq{<script src="/__testes/base.js"></script>}
        . qq{<script src="/__testes/$roteiro.js"></script>};
    my $fim = rindex(lc $html, '</body>');
    if ($fim < 0) {
        return $html . $scripts;
    }
    substr($html, $fim, 0) = $scripts;
    return $html;
}

sub le_arquivo {
    my ($caminho) = @_;
    open my $f, '<:raw', $caminho or return undef;
    local $/;
    return scalar <$f>;
}

sub responde {
    my ($c, $caminho, $consulta) = @_;
    my $dados;
    if ($caminho =~ m{^__testes/(\w+\.js)$}) {
        $dados = le_arquivo("$Bin/$1");
    } elsif ($caminho !~ /\.\./) {
        $dados = le_arquivo("$raiz/$caminho");
    }
    if (!defined $dados) {
        print $c "HTTP/1.0 404 Not Found\r\nContent-Length: 0\r\n\r\n";
        return;
    }
    my ($ext) = $caminho =~ /(\w+)$/;
    my ($roteiro) = $consulta =~ /(?:^|&)teste=(\w+)/;
    if ($ext eq 'html' && defined $roteiro) {
        my $com_portao = $consulta !~ /(?:^|&)portao=0(?:&|$)/;
        $dados = insere_testes($dados, $roteiro, $com_portao);
    }
    my $tipo = $tipo{$ext} // 'application/octet-stream';
    print $c "HTTP/1.0 200 OK\r\nContent-Type: $tipo\r\n";
    print $c 'Content-Length: ', length $dados, "\r\n\r\n", $dados;
}

my $s = IO::Socket::INET->new(
    LocalAddr => '127.0.0.1',
    LocalPort => $porta,
    Listen => 50,
    ReuseAddr => 1,
) or die "porta $porta: $!";
$| = 1;
print 'porta ', $s->sockport, "\n";

# Lê o pedido com limite de tempo: uma conexão ociosa (pré-conexão do
# Chrome) não pode travar o servidor. Usa sysread porque o select não
# enxerga o que o <$c> já guardou em buffer.
sub le_pedido {
    my ($c) = @_;
    my $seletor = IO::Select->new($c);
    my $pedido = '';
    while ($pedido !~ /\r?\n\r?\n/) {
        return undef unless $seletor->can_read(2);
        my $lido = sysread($c, $pedido, 4096, length $pedido);
        return undef unless $lido;
    }
    return $pedido;
}

while (my $c = $s->accept) {
    my $pedido = le_pedido($c);
    if (!defined $pedido) {
        close $c;
        next;
    }
    my ($caminho, $consulta) = $pedido =~ m{^GET /([\w./-]*)(?:\?(\S*))?};
    if (defined $caminho) {
        $caminho = 'index.html' if $caminho eq '';
        responde($c, $caminho, $consulta // '');
    } else {
        print $c "HTTP/1.0 404 Not Found\r\nContent-Length: 0\r\n\r\n";
    }
    close $c;
}
