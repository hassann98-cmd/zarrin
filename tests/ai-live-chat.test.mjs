import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { restStreamRequest } from "../src/lib/api.js";

function settings() {
  globalThis.window = {
    location: { href: "https://shop.example/", origin: "https://shop.example" },
    JLuxeThemeSettings: { rest: { root: "https://shop.example/wp-json/jluxe/v1/" } },
  };
}

test("live assistant stream returns stored handoff JSON instead of throwing unavailable-stream", async () => {
  settings();
  const handoff = { mode: "waiting_human", stored: true, message_id: 37 };
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    headers: { get: (name) => name.toLowerCase() === "content-type" ? "application/json; charset=utf-8" : null },
    json: async () => handoff,
  });
  assert.deepEqual(await restStreamRequest("assistant/stream", {}, () => {}, { authenticated: false }), handoff);
});

test("live chat source declares schema migration, protected pinned cleanup, app DTO routes and stable poll refs", async () => {
  const php = await readFile(new URL("../inc/ai-live-chat.php", import.meta.url), "utf8");
  const widget = await readFile(new URL("../src/islands/AiAssistant.js", import.meta.url), "utf8");
  assert.match(php, /get_option\( 'jluxe_live_chat_schema' \)[\s\S]*?'2'/);
  assert.match(php, /\$unread_increment = \( \$unread && 'user' === \$role \) \? ', unread_admin = unread_admin \+ 1' : '';/);
  assert.match(php, /jluxe_live_chat_format_session\( \$session \)\['is_online'\]/);
  assert.match(php, /jluxe_send_free_text_sms\( '0' \. ltrim\( \$phone, '0' \), \$text \)/);
  assert.match(php, /'last_customer_seen_at'\s*=>\s*\$now/);
  assert.doesNotMatch(php.slice(php.indexOf('function jluxe_live_chat_poll'), php.indexOf('function jluxe_live_chat_datetime')), /last_message_at\s*=/);
  assert.match(php, /DELETE m FROM \$messages m INNER JOIN \$sessions s ON s\.id = m\.session_id WHERE s\.pinned = 0/);
  assert.match(php, /function jluxe_live_chat_format_session/);
  assert.match(php, /function jluxe_live_chat_format_message/);
  assert.match(php, /'jluxe_mobile_app_push_notification', 'live_chat'/);
  assert.match(widget, /restRequest\("live-chat\/send"/);
  assert.match(widget, /lastMessageIdRef/);
  const pollingEffect = widget.slice(widget.indexOf('if (!open || !chatHasMessages'), widget.indexOf('useDialog(open && !lightbox'));
  assert.match(pollingEffect, /poll\(\);\s*const timer = window\.setInterval\(poll,/);
  assert.doesNotMatch(widget, /window\.prompt\s*\(/);
  assert.doesNotMatch(widget, /\}, \[open, liveMode, messages\]\)/);
});

test("live-chat quotas isolate poll, send and handoff, and push/email side effects are bounded and idempotent", async () => {
  const php = await readFile(new URL("../inc/ai-live-chat.php", import.meta.url), "utf8");
  const rate = php.slice(php.indexOf("function jluxe_live_chat_rate_limit"), php.indexOf("function jluxe_live_chat_dispatch_push"));
  const push = php.slice(php.indexOf("function jluxe_live_chat_dispatch_push"), php.indexOf("function jluxe_live_chat_public_routes"));
  const handoff = php.slice(php.indexOf("function jluxe_live_chat_handoff"), php.indexOf("function jluxe_live_chat_send"));
  const send = php.slice(php.indexOf("function jluxe_live_chat_send"), php.indexOf("function jluxe_live_chat_poll"));
  const beforeAi = php.slice(php.indexOf("function jluxe_live_chat_before_ai"), php.indexOf("function jluxe_live_chat_after_ai"));

  assert.match(rate, /function jluxe_live_chat_rate_limit\( string \$action = 'poll', string \$session_token = '' \)/);
  assert.match(rate, /'live_chat_poll'.*?'max'\s*=>\s*30.*?'window'\s*=>\s*MINUTE_IN_SECONDS/s);
  assert.match(rate, /'live_chat_send_ip'.*?'max'\s*=>\s*10.*?'window'\s*=>\s*MINUTE_IN_SECONDS/s);
  assert.match(rate, /'live_chat_send_session'.*?'max'\s*=>\s*8.*?'window'\s*=>\s*MINUTE_IN_SECONDS/s);
  assert.match(rate, /'live_chat_handoff_ip'.*?'max'\s*=>\s*4.*?10 \* MINUTE_IN_SECONDS/s);
  assert.match(rate, /'live_chat_handoff_session'.*?'max'\s*=>\s*2.*?10 \* MINUTE_IN_SECONDS/s);

  assert.match(push, /'live_chat_push_session'.*?'max'\s*=>\s*1.*?'window'\s*=>\s*20/s);
  assert.match(push, /'live_chat_push_ip'.*?'max'\s*=>\s*8.*?10 \* MINUTE_IN_SECONDS/s);
  assert.match(push, /'live_chat_push_global'.*?'max'\s*=>\s*30.*?10 \* MINUTE_IN_SECONDS/s);
  assert.ok(send.indexOf("jluxe_live_chat_store(") < send.indexOf("jluxe_live_chat_dispatch_push("), "the customer message is persisted before a rate-limited push is attempted");
  assert.match(handoff, /\$already_handed_off\s*=\s*in_array/);
  const firstHandoff = handoff.indexOf("if ( ! $already_handed_off )");
  assert.ok(firstHandoff >= 0, "first handoff side effects have an explicit idempotency guard");
  const guardedHandoff = handoff.slice(firstHandoff);
  assert.match(guardedHandoff, /jluxe_live_chat_store\([\s\S]*?jluxe_live_chat_dispatch_push\([\s\S]*?wp_mail\(/);
  assert.match(guardedHandoff, /'live_chat_email_ip'.*?'max'\s*=>\s*3.*?15 \* MINUTE_IN_SECONDS/s);
  assert.match(handoff, /jluxe_live_chat_rate_limit\( 'handoff', \$token \)/);
  assert.match(send, /jluxe_live_chat_rate_limit\( 'send', \$token \)/);
  assert.match(beforeAi, /jluxe_live_chat_rate_limit\( 'send', \$token \)/);
});
