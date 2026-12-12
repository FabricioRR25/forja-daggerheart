/* Portão de entrada: quem ainda não entrou (login ou "continuar sem conta")
   é mandado para a página de login antes de ver a ferramenta.
   Fica no topo do <head>, antes de tudo, para redirecionar sem piscar a página. */
(function () {
  try {
    if (localStorage.getItem("portao") || localStorage.getItem("sessao")) {
      if (!localStorage.getItem("portao")) localStorage.setItem("portao", "1");
      return;
    }
  } catch (e) { return; }
  var aqui = location.pathname.split("/").pop() || "index.html";
  /* o # vai junto: volta para a mesma parte e o mesmo monstro */
  location.replace(
    "login.html?next=" + encodeURIComponent(aqui + location.hash)
  );
})();
