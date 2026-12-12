# Verificação de formato.
# Uso: perl tests/formato.pl <arquivo> ...
# Imprime "arquivo:linha motivo" e sai com 1 se achar problema.
#
# Regras (todas as linguagens):
#   - sem tab;
#   - sem espaço no fim da linha (um CR final é ignorado);
#   - o arquivo termina em uma quebra de linha;
#   - indentação múltipla de 2 (.pl: de 4);
#   - a indentação não sobe mais de um nível de uma linha para a outra
#     (linhas em branco não contam).
# Só em JS (.js, e o conteúdo de <script> em .html):
#   - linha com até 80 colunas.
#
# Exceções:
#   - o conteúdo de template literals com várias linhas não é verificado
#     (nem a linha que o fecha);
#   - linha de JS acima de 80 colunas passa se a coluna 81 cai dentro de
#     um texto entre aspas, um regex, um template ou um endereço http(s)
#     que, sozinho numa linha com a indentação desta mais um nível,
#     ainda passaria de 80 colunas;
#   - linhas de continuação de comentário de bloco ( * texto) podem ter
#     um espaço a mais na indentação, e não entram na regra de subida.
#
# O leitor de JS é simples: entende aspas, templates com ${...}, regex,
# // e /* */. Ele existe só para saber o que é texto e o que é comentário.
# Em .css só valem aspas e /* */ (sem //, template nem regex).
use strict;
use warnings;
use utf8;
use Encode qw(decode);

binmode(STDOUT, ':encoding(UTF-8)');

my $max_js = 80;
my $problemas = 0;

sub avisa {
    my ($arquivo, $n, $motivo) = @_;
    print "$arquivo:$n $motivo\n";
    $problemas++;
}

# Estado do leitor de JS, mantido de uma linha para a outra.
# pilha: 'T' (dentro de template) ou o número de chaves abertas em ${ }.
my (@pilha, $em_comentario);
my $modo_css = 0;

sub reinicia_leitor {
    @pilha = ();
    $em_comentario = 0;
}

sub fim_de_regex {
    my ($s, $i) = @_;
    my $n = length $s;
    my $classe = 0;
    while ($i < $n) {
        my $c = substr($s, $i, 1);
        if ($c eq '\\') {
            $i++;
        } elsif ($c eq '[') {
            $classe = 1;
        } elsif ($c eq ']') {
            $classe = 0;
        } elsif ($c eq '/' && !$classe) {
            return $i;
        }
        $i++;
    }
    return $n - 1;
}

# Lê uma linha de JS. Devolve (textos, interior, comentario_no_inicio):
# textos é uma lista de [inicio, fim] de trechos que não se quebram;
# interior diz se a linha começa dentro de um template.
sub le_linha {
    my ($s) = @_;
    my @textos;
    my $interior = (@pilha && $pilha[-1] eq 'T') ? 1 : 0;
    my $comentario = $em_comentario;
    my $n = length $s;
    my $i = 0;
    my $ultimo = '(';
    my $inicio_texto = $interior ? 0 : undef;
    while ($i < $n) {
        my $c = substr($s, $i, 1);
        my $dois = substr($s, $i, 2);
        if ($em_comentario) {
            my $f = index($s, '*/', $i);
            if ($f < 0) {
                last;
            }
            $em_comentario = 0;
            $i = $f + 2;
        } elsif (@pilha && $pilha[-1] eq 'T') {
            if ($c eq '\\') {
                $i += 2;
                next;
            }
            if ($c eq '`') {
                push @textos, [$inicio_texto, $i];
                pop @pilha;
                $ultimo = 'a';
            } elsif ($dois eq '${') {
                push @textos, [$inicio_texto, $i];
                push @pilha, 0;
                $ultimo = '(';
                $i++;
            }
            $i++;
        } elsif ($c =~ /\s/) {
            $i++;
        } elsif ($dois eq "//" && !$modo_css) {
            last;
        } elsif ($dois eq '/*') {
            $em_comentario = 1;
            $i += 2;
        } elsif ($c eq '"' || $c eq "'") {
            my $f = $i + 1;
            while ($f < $n && substr($s, $f, 1) ne $c) {
                $f++ if substr($s, $f, 1) eq '\\';
                $f++;
            }
            push @textos, [$i, $f];
            $ultimo = 'a';
            $i = $f + 1;
        } elsif ($c eq "`" && !$modo_css) {
            push @pilha, 'T';
            $inicio_texto = $i;
            $i++;
        } elsif ($c eq "/" && !$modo_css && $ultimo =~ /^[(,=:\[!&|?{};+\-*%<>~^]$/) {
            my $f = fim_de_regex($s, $i + 1);
            push @textos, [$i, $f];
            $ultimo = 'a';
            $i = $f + 1;
        } elsif ($c =~ /\w/) {
            my ($palavra) = substr($s, $i) =~ /^(\w+)/;
            my $operador = $palavra =~ /^(return|typeof|case|in|of)$/;
            $ultimo = $operador ? '(' : 'a';
            $i += length $palavra;
        } else {
            if (@pilha && $pilha[-1] ne 'T') {
                if ($c eq '{') {
                    $pilha[-1]++;
                } elsif ($c eq '}') {
                    if ($pilha[-1] == 0) {
                        pop @pilha;
                        $inicio_texto = $i;
                        $i++;
                        next;
                    }
                    $pilha[-1]--;
                }
            }
            $ultimo = $c;
            $i++;
        }
        if (@pilha && $pilha[-1] eq 'T' && !defined $inicio_texto) {
            $inicio_texto = $i;
        }
    }
    if (@pilha && $pilha[-1] eq 'T') {
        push @textos, [$inicio_texto // 0, $n];
    }
    while ($s =~ m{https?://\S+}g) {
        push @textos, [$-[0], $+[0] - 1];
    }
    return (\@textos, $interior, $comentario);
}

sub cai_em_texto {
    my ($textos, $pos, $indent) = @_;
    for my $t (@$textos) {
        next if $pos < $t->[0] || $pos > $t->[1];
        my $largura = $t->[1] - $t->[0] + 1;
        return 1 if $indent + 2 + $largura > $max_js;
    }
    return 0;
}

sub confere {
    my ($arquivo) = @_;
    open my $f, '<:raw', $arquivo or do {
        print "$arquivo:0 não foi possível abrir\n";
        $problemas++;
        return;
    };
    local $/;
    my $bruto = <$f>;
    close $f;
    my $texto = decode('UTF-8', $bruto);
    my ($ext) = $arquivo =~ /\.(\w+)$/;
    $ext = lc($ext // '');
    my $passo = $ext eq 'pl' ? 4 : 2;
    my $le_js = ($ext eq "js" || $ext eq "css") ? 1 : 0;
    $modo_css = $ext eq "css" ? 1 : 0;
    my $em_script = 0;
    reinicia_leitor();

    if ($texto ne '' && $texto !~ /\n\z/) {
        my $total = () = $texto =~ /\n/g;
        avisa($arquivo, $total + 1, 'o arquivo não termina em quebra de linha');
    }
    my @linhas = split /\n/, $texto, -1;
    pop @linhas if @linhas && $linhas[-1] eq '';
    my $anterior;
    my $n = 0;
    for my $linha (@linhas) {
        $n++;
        $linha =~ s/\r\z//;
        my $js = $le_js || ($ext eq 'html' && $em_script);
        my ($textos, $interior, $comentario) = ([], 0, 0);
        if ($js) {
            ($textos, $interior, $comentario) = le_linha($linha);
        }
        if ($ext eq 'html') {
            if ($linha =~ /<script\b(?![^>]*\bsrc=)[^>]*>(?!.*<\/script>)/i) {
                $em_script = 1;
                reinicia_leitor();
            } elsif ($linha =~ /<\/script>/i) {
                $em_script = 0;
            }
        }
        next if $interior;
        if ($linha =~ /\t/) {
            avisa($arquivo, $n, 'tab');
        }
        if ($linha =~ /[ \t]+\z/) {
            avisa($arquivo, $n, 'espaço no fim da linha');
        }
        if ($linha =~ /^\s*$/) {
            next;
        }
        my ($espacos) = $linha =~ /^( *)/;
        my $indent = length $espacos;
        my $continuacao = $comentario && $linha =~ /^ *\*/;
        if ($indent % $passo != 0 && !($continuacao && $indent % $passo == 1)) {
            avisa($arquivo, $n, "indentação $indent não é múltipla de $passo");
        }
        if (!$comentario && $linha !~ /^ *\t/) {
            if (defined $anterior && $indent > $anterior + $passo) {
                avisa($arquivo, $n, "indentação sobe de $anterior para $indent");
            }
            $anterior = $indent;
        }
        if ($ext ne "css" && $js && length($linha) > $max_js) {
            if (!cai_em_texto($textos, $max_js, $indent)) {
                my $colunas = length $linha;
                avisa($arquivo, $n, "linha com $colunas colunas (máx. $max_js)");
            }
        }
    }
}

confere($_) for @ARGV;
exit($problemas ? 1 : 0);
