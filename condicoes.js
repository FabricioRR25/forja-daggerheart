/* Condições do Daggerheart: a palavra vira um botão e abre uma janela explicando como funciona.
   Resumo em português do SRD 1.0 do Daggerheart (© Critical Role, LLC, sob a Darrington Press Community Gaming License). */
const Cond = (() => {
  const DADOS = {
    "Escondido": {
      resumo: "Os inimigos não sabem onde você está.",
      como: ["Você fica Escondido quando está fora da vista de todos os inimigos e eles não sabem de outro modo onde você se encontra.",
        "Toda rolagem feita contra uma criatura Escondida tem desvantagem."],
      fim: "A condição acaba quando um adversário se move para um lugar de onde veria a criatura, quando ela entra na linha de visão dele ou quando ela faz um ataque.",
      dica: "Cobertura, escuridão e névoa ajudam a ficar Escondido. Quem ataca de surpresa perde a condição logo depois."
    },
    "Contido": {
      resumo: "Não pode se mover, mas ainda age.",
      como: ["Uma criatura Contida não pode se mover, mas continua podendo realizar ações a partir de onde está: atacar, usar habilidades, conjurar e assim por diante."],
      fim: "Costuma ser uma condição temporária. Um personagem se livra fazendo uma rolagem de ação bem-sucedida com um traço adequado (muitas habilidades pedem Força ou Agilidade). Um adversário se livra quando o Mestre o coloca em destaque e descreve como ele escapa, sem rolagem, gastando esse destaque. Se o texto da habilidade disser outra forma de se livrar, vale o texto.",
      dica: "Contido não impede de lançar magias, atacar de longe ou falar: só tira o deslocamento."
    },
    "Vulnerável": {
      resumo: "Todas as rolagens contra a criatura têm vantagem.",
      como: ["Toda rolagem que tem como alvo uma criatura Vulnerável tem vantagem."],
      fim: "Costuma ser uma condição temporária: o personagem a remove com uma rolagem de ação bem-sucedida num traço adequado; o adversário, quando o Mestre o coloca em destaque e ele se recompõe (sem rolagem).",
      dica: "Vantagem: some um d6 ao resultado da rolagem. Desvantagem: subtraia um d6."
    }
  };
  const GERAL = "Regras gerais: a mesma condição não se acumula no mesmo alvo, a menos que o texto diga o contrário. Condições temporárias saem com um movimento contra elas (rolagem de ação ou destaque do adversário). Condições especiais só saem quando o texto da habilidade que as aplicou manda.";
  /* aceita o gênero e o plural; só reconhece com inicial maiúscula, como o app escreve */
  const RE = /(Escondid[oa]s?|Contid[oa]s?|Vulner[áa]ve(?:l|is))/g;
  const chave = w => /^Escondid/.test(w) ? "Escondido" : /^Contid/.test(w) ? "Contido" : "Vulnerável";
  const mk = (t, x, c) => { const e = document.createElement(t); if (x != null) e.textContent = x; if (c) e.className = c; return e; };

  function abrir(nome) {
    const d = DADOS[nome]; if (!d) return;
    const box = mk("dialog", null, "ficha cond-modal"), sheet = mk("div", null, "sheet");
    box.setAttribute("aria-label", "Condição " + nome);
    sheet.append(mk("h2", nome), mk("div", "Condição padrão", "sub"), mk("p", d.resumo, "desc"));
    sheet.append(mk("div", "Como funciona", "sub"));
    for (const p of d.como) sheet.append(mk("p", p));
    sheet.append(mk("div", "Como acaba", "sub"), mk("p", d.fim), mk("p", d.dica, "note"), mk("p", GERAL, "note"));
    const outras = mk("div", null, "cond-outras");
    for (const k of Object.keys(DADOS)) if (k !== nome) { const b = mk("button", k); b.type = "button"; b.onclick = () => { box.close(); box.remove(); abrir(k); }; outras.append(b); }
    const fechar = mk("button", "Fechar", "main"); fechar.type = "button"; fechar.onclick = () => box.close();
    const act = mk("div", null, "actions"); act.append(fechar, mk("span", "Ver também:", "note"), outras);
    box.append(sheet, act);
    box.addEventListener("close", () => box.remove());
    box.addEventListener("click", e => { if (e.target === box) box.close(); });
    document.body.append(box); box.showModal(); fechar.focus();
  }

  /* troca cada condição encontrada nos textos do elemento por um botão clicável */
  function enfeitar(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement && !n.parentElement.closest(".cond, a, button, textarea, input, select") && RE.test(n.nodeValue) ? (RE.lastIndex = 0, NodeFilter.FILTER_ACCEPT) : (RE.lastIndex = 0, NodeFilter.FILTER_REJECT) });
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const n of nodes) {
      const frag = document.createDocumentFragment(), s = n.nodeValue; let last = 0;
      s.replace(RE, (w, _g, i) => {
        frag.append(s.slice(last, i));
        const b = mk("button", w, "cond"); b.type = "button"; b.contentEditable = "false"; b.title = `${chave(w)}: ${DADOS[chave(w)].resumo} Clique para ver como funciona.`;
        b.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); abrir(chave(w)); };
        frag.append(b); last = i + w.length; return w;
      });
      frag.append(s.slice(last)); n.replaceWith(frag);
    }
    return root;
  }
  /* para textos editáveis: ao editar vira texto puro; ao sair, as condições voltam a ser clicáveis */
  function editavel(span, mostrar) {
    span.addEventListener("focusin", e => { if (e.target.closest && e.target.closest(".cond")) return; if (span.querySelector(".cond")) span.textContent = span.textContent; });
    span.addEventListener("focusout", e => { if (e.relatedTarget && span.contains(e.relatedTarget)) return; if (mostrar) mostrar(); enfeitar(span); });
    return enfeitar(span);
  }
  return { abrir, enfeitar, editavel, nomes: Object.keys(DADOS) };
})();
