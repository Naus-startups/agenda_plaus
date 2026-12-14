#!/usr/bin/env node
/*
 * Submete as páginas públicas do Agenda+ ao IndexNow (Bing, Yandex, Seznam, Naver...).
 * Manual de propósito: não corre em build nem em deploy. Correr depois de publicar alterações:
 *
 *   node apps/web/scripts/submit-indexnow.mjs            # envia
 *   node apps/web/scripts/submit-indexnow.mjs --dry-run  # só mostra o pedido
 *
 * A chave tem de estar online em KEY_LOCATION antes de enviar (apps/web/public/<chave>.txt).
 * Documentação: https://www.indexnow.org/documentation
 */

const ENDPOINT = "https://api.indexnow.org/indexnow";
const HOST = "www.agendaplus.online";
const KEY = "840d7443670e450b817477e89cb69f7a";
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`;

// Só páginas públicas. Nada de login, cadastro ou painel.
const URL_LIST = [
  `https://${HOST}/`,
  `https://${HOST}/perguntas-frequentes`,
  `https://${HOST}/app-do-cliente`,
  `https://${HOST}/termos`,
  `https://${HOST}/termos/privacidade`,
];

// O IndexNow rejeita (422) URLs de outro host; falhar aqui é mais claro.
for (const url of URL_LIST) {
  if (new URL(url).host !== HOST) throw new Error(`URL fora de ${HOST}: ${url}`);
}

const body = { host: HOST, key: KEY, keyLocation: KEY_LOCATION, urlList: URL_LIST };

if (process.argv.includes("--dry-run")) {
  console.log(`POST ${ENDPOINT}`);
  console.log(JSON.stringify(body, null, 2));
  process.exit(0);
}

const response = await fetch(ENDPOINT, {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify(body),
});

const MESSAGES = {
  200: "OK: URLs submetidos.",
  202: "Aceite: a chave ainda vai ser validada.",
  400: "Pedido inválido.",
  403: "Chave inválida ou não encontrada em keyLocation.",
  422: "URLs não pertencem ao host ou a chave não corresponde.",
  429: "Demasiados pedidos: tentar mais tarde.",
};

console.log(`${response.status} ${MESSAGES[response.status] ?? response.statusText}`);
const text = await response.text();
if (text) console.log(text);
if (!response.ok) process.exit(1);
