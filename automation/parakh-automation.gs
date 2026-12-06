/**
 * Parakh - sheet automation (Google Apps Script)
 *
 * Install: open the Master Database sheet > Extensions > Apps Script,
 * paste this file, save, then run setupTriggers() once and approve access.
 *
 * Optional, for Telegram posting: Project Settings > Script properties
 *   TELEGRAM_BOT_TOKEN  = token from @BotFather
 *   TELEGRAM_CHAT_ID    = @your_channel_name for a public channel. For a private
 *                         channel, leave it out and use Parakh > Find my private channel ID.
 *
 * One-time Settings: amazon_tracking_id (your Associates tracking ID, e.g. name-21)
 * and, optionally, auto_approve (TRUE skips your approval tap). auto_approve only
 * works when manual_approval_required is FALSE; while it is TRUE, every product
 * still waits for your tap.
 *
 * The weekly flow, with no work from you except one tap per product:
 *   1. A scheduled Claude task adds new researched products with ASINs (Sunday).
 *   2. checkProducts builds the affiliate link from ASIN + tracking ID.
 *   3. requestApprovals sends you each new product on Telegram with Approve / Reject.
 *   4. Approve -> post drafted and queued -> posted inside your posting hours.
 *   5. Monday email report.
 *
 * What runs on its own:
 *   checkProducts      daily   - IDs, categories, names, affiliate links, Report timestamp
 *   requestApprovals   daily   - Approve / Reject buttons to you on Telegram (or auto_approve)
 *   draftContentQueue  daily   - draft posts for approved products not yet queued
 *   postApprovedPosts  hourly  - posts ContentQueue rows with status "approved"
 *                                (inside the posting hours and daily cap in Settings)
 *   postDailyDigest    hourly  - one round-up post a day at telegram_digest_hour
 *   sendSubscriberDigest hourly - round-up by private message to people who used /subscribe
 *
 * Bot replies (/tech, /search, /latest...): see section 3b to switch them on.
 *   emailWeeklyReport  Monday  - emails you the Report tab summary
 *
 * Nothing is published until a product's approval_status is "approved". Approving
 * a product also approves its post: draftContentQueue queues the drafted post as
 * "approved", and it goes out inside your posting hours. To review a post's text
 * first, change its ContentQueue status to anything else before the next hourly run.
 *
 * "Checked <date>" on the website comes from last_verified_at. It is filled in only
 * when you approve a product yourself, never by auto_approve.
 */

const SITE_URL = 'https://smartshoppingindia.netlify.app';
const CATEGORY_MAP = {
  'tech & gadgets': 'Tech & Gadgets', 'charger': 'Tech & Gadgets', 'wall charger': 'Tech & Gadgets',
  'mice': 'Tech & Gadgets', 'mouse': 'Tech & Gadgets', 'electronics': 'Tech & Gadgets',
  'home & kitchen': 'Home & Kitchen', 'kitchen': 'Home & Kitchen', 'home': 'Home & Kitchen',
  'work from home': 'Work From Home', 'wfh': 'Work From Home', 'office': 'Work From Home',
};
const CATEGORY_SLUG = {
  'Tech & Gadgets': 'tech-gadgets', 'Home & Kitchen': 'home-kitchen', 'Work From Home': 'work-from-home',
};

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Parakh')
    .addItem('Check setup (find problems)', 'checkSetup')
    .addSeparator()
    .addItem('Check products now', 'checkProducts')
    .addItem('Send me approval requests now', 'requestApprovals')
    .addItem('Draft posts for approved products', 'draftContentQueue')
    .addItem('Post approved posts now', 'postApprovedPosts')
    .addItem('Post daily round-up now', 'postDailyDigestNow')
    .addItem('Post welcome message and pin it', 'postWelcomeAndPin')
    .addItem('Find my private channel ID', 'findChannelId')
    .addItem('Connect bot replies', 'connectBotReplies')
    .addItem('Update website now', 'rebuildWebsiteNow')
    .addItem('Email me the report', 'emailWeeklyReport')
    .addSeparator()
    .addItem('Set up automatic runs', 'setupTriggers')
    .addToUi();
}

function setupTriggers() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('checkProducts').timeBased().everyDays(1).atHour(7).create();
  ScriptApp.newTrigger('requestApprovals').timeBased().everyDays(1).atHour(8).create();
  ScriptApp.newTrigger('draftContentQueue').timeBased().everyHours(1).create();
  ScriptApp.newTrigger('postApprovedPosts').timeBased().everyHours(1).create();
  ScriptApp.newTrigger('postDailyDigest').timeBased().everyHours(1).create();
  ScriptApp.newTrigger('sendSubscriberDigest').timeBased().everyHours(1).create();
  ScriptApp.newTrigger('emailWeeklyReport').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(9).create();
  ScriptApp.newTrigger('pollTelegram').timeBased().everyMinutes(1).create();
  alert_('Automatic runs are on, including bot replies (the bot answers within a minute).');
}

/* ---------- helpers ---------- */

function sheet_(name) { return SpreadsheetApp.getActive().getSheetByName(name); }

function table_(name) {
  const sh = sheet_(name);
  const values = sh.getDataRange().getValues();
  const head = values.shift();
  const col = {};
  head.forEach((h, i) => (col[h] = i));
  return { sh, head, col, rows: values };
}

function setting_(key) {
  const t = table_('Settings');
  const row = t.rows.find(r => r[t.col.setting] === key);
  return row ? row[t.col.value] : '';
}

function appendNote_(current, note) {
  return String(current).indexOf(note) >= 0 ? current : (current ? current + ' | ' : '') + note;
}

/* ---------- 1. Product checks ---------- */

function checkProducts() {
  const t = table_('Products');
  const c = t.col;
  let next = t.rows
    .map(r => String(r[c.product_id]).match(/^SSI-(\d+)$/))
    .filter(Boolean)
    .reduce((m, x) => Math.max(m, Number(x[1])), 0);

  t.rows.forEach(r => {
    const id = String(r[c.product_id]);
    if (id.startsWith('DEMO-') || !String(r[c.product_name]).trim()) return;

    if (!id) r[c.product_id] = 'SSI-' + String(++next).padStart(3, '0');
    r[c.product_name] = String(r[c.product_name]).replace(/\s+/g, ' ').trim();

    const cat = CATEGORY_MAP[String(r[c.category]).trim().toLowerCase()];
    if (cat) r[c.category] = cat;
    else r[c.notes] = appendNote_(r[c.notes], 'Check category: use Tech & Gadgets, Home & Kitchen or Work From Home');

    if (!r[c.approval_status]) r[c.approval_status] = setting_('default_status') || 'research';
    if (!r[c.currency]) r[c.currency] = 'INR';
    if (!r[c.disclosure_included]) r[c.disclosure_included] = 'No';

    const tag = String(setting_('amazon_tracking_id') || '').trim();
    if (!r[c.special_link] && r[c.asin] && tag) {
      r[c.special_link] = 'https://www.amazon.in/dp/' + String(r[c.asin]).trim() + '?tag=' + encodeURIComponent(tag);
    }
    const link = String(r[c.special_link]);
    if (link && !/^https:\/\/(link\.amazon|amzn\.to)\//.test(link) && !/^https:\/\/www\.amazon\.in\/dp\/\w+\?tag=/.test(link)) {
      r[c.notes] = appendNote_(r[c.notes], 'special_link is not a SiteStripe Special Link');
    }
    if (!r[c.asin]) r[c.notes] = appendNote_(r[c.notes], 'Add ASIN');
    if (r[c.approval_status] === 'approved') r[c.disclosure_included] = 'Yes';
  });

  if (t.rows.length) t.sh.getRange(2, 1, t.rows.length, t.head.length).setValues(t.rows);
  sheet_('Report').getRange('D1').setValue('Last automatic check: ' +
    Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd HH:mm'));
}

/* ---------- 2. Draft posts ---------- */

function draftContentQueue() {
  const p = table_('Products');
  const q = table_('ContentQueue');
  const queued = new Set(q.rows.map(r => r[q.col.product_id]));
  const disclosure = setting_('affiliate_disclosure');
  let n = q.rows.length;

  const drafts = p.rows
    .filter(r => r[p.col.approval_status] === 'approved' && r[p.col.special_link] && !queued.has(r[p.col.product_id]))
    .map(r => {
      const id = r[p.col.product_id];
      const slug = CATEGORY_SLUG[r[p.col.category]] || '';
      const url = SITE_URL + (slug ? '/category/' + slug : '/') +
        '?utm_source=telegram&utm_medium=social&utm_campaign=' + encodeURIComponent(id);
      const row = new Array(q.head.length).fill('');
      row[q.col.content_id] = 'POST-' + String(++n).padStart(3, '0');
      row[q.col.product_id] = id;
      row[q.col.platform] = 'telegram';
      row[q.col.language] = 'Hinglish';
      row[q.col.format] = 'text';
      row[q.col.headline] = r[p.col.product_name];
      row[q.col.body_copy] = 'Kiske liye: ' + r[p.col.intended_buyer] + '\n' + r[p.col.editorial_angle] +
        '\nKharidne se pehle price aur specs listing par check karein.';
      row[q.col.cta] = 'Details dekhein';
      row[q.col.affiliate_disclosure] = 'Ad. ' + disclosure;
      row[q.col.destination_url] = url;
      row[q.col.status] = 'approved'; // you already approved the product
      row[q.col.reviewer_notes] = 'Auto-drafted ' + istDay_();
      return row;
    });

  if (drafts.length) q.sh.getRange(q.rows.length + 2, 1, drafts.length, q.head.length).setValues(drafts);
}

/* ---------- 3. Telegram: channel posting ---------- */

/**
 * Channel posting rules (all set in the Settings tab):
 *   telegram_post_start_hour / telegram_post_end_hour  posting window, IST
 *   telegram_max_posts_per_day                          cap on channel posts
 *   telegram_link_mode                                  website (default) or amazon
 *
 * ContentQueue "format" column decides the post type:
 *   text   plain post with buttons
 *   photo  picture post; put the picture's https link in reviewer_notes as "image: https://..."
 *   poll   asks readers a question; headline = question, body_copy = options, one per line
 */

function tg_(method, payload) {
  const token = PropertiesService.getScriptProperties().getProperty('TELEGRAM_BOT_TOKEN');
  if (!token) throw new Error('Add TELEGRAM_BOT_TOKEN in Script properties');
  const res = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/' + method, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify(payload),
  });
  return JSON.parse(res.getContentText());
}

function siteUrl_() { return String(setting_('website_url') || SITE_URL).replace(/\/$/, ''); }

function utm_(url, campaign) {
  return url + (url.indexOf('?') >= 0 ? '&' : '?') +
    'utm_source=telegram&utm_medium=social&utm_campaign=' + encodeURIComponent(campaign);
}

// Where a product button points. Amazon links go out only when both settings allow it.
function productLink_(p, product, campaign) {
  const allowAmazon = setting_('telegram_link_mode') === 'amazon' &&
    String(setting_('amazon_telegram_permission')).toUpperCase() === 'APPROVED';
  if (allowAmazon && product && product[p.col.special_link]) return product[p.col.special_link];
  const slug = product ? CATEGORY_SLUG[product[p.col.category]] : '';
  return utm_(siteUrl_() + (slug ? '/category/' + slug : '/'), campaign);
}

function buttons_(rows) {
  return { inline_keyboard: rows.map(r => r.map(b => ({ text: b[0], url: b[1] }))) };
}

function istHour_() { return Number(Utilities.formatDate(new Date(), 'Asia/Kolkata', 'H')); }
function istDay_(d) { return Utilities.formatDate(d || new Date(), 'Asia/Kolkata', 'yyyy-MM-dd'); }

function postApprovedPosts() {
  const chat = PropertiesService.getScriptProperties().getProperty('TELEGRAM_CHAT_ID');
  if (!chat) return;
  const start = Number(setting_('telegram_post_start_hour') || 9);
  const end = Number(setting_('telegram_post_end_hour') || 21);
  const hour = istHour_();
  if (hour < start || hour >= end) return;

  const q = table_('ContentQueue');
  const c = q.col;
  const p = table_('Products');
  const today = istDay_();
  const now = new Date();
  let left = Number(setting_('telegram_max_posts_per_day') || 3) - q.rows.filter(r =>
    r[c.platform] === 'telegram' && r[c.published_at] && istDay_(new Date(r[c.published_at])) === today &&
    r[c.format] !== 'digest').length;

  q.rows.forEach((r, i) => {
    if (left <= 0) return;
    if (r[c.platform] !== 'telegram' || r[c.status] !== 'approved' || r[c.published_at]) return;
    if (r[c.scheduled_at] && new Date(r[c.scheduled_at]) > now) return;
    if (!r[c.affiliate_disclosure]) return; // never post without the disclosure

    const product = p.rows.find(x => x[p.col.product_id] === r[c.product_id]);
    const body = sendPost_(chat, r, c, product, p);
    const rowNo = i + 2;
    if (body.ok) {
      left--;
      q.sh.getRange(rowNo, c.status + 1).setValue('posted');
      q.sh.getRange(rowNo, c.published_at + 1).setValue(now);
      q.sh.getRange(rowNo, c.post_url + 1).setValue(postUrl_(chat, body.result.message_id));
      if (product) {
        const pr = p.rows.indexOf(product) + 2;
        if (!product[p.col.published_at]) p.sh.getRange(pr, p.col.published_at + 1).setValue(now);
      }
    } else {
      q.sh.getRange(rowNo, c.status + 1).setValue('error');
      q.sh.getRange(rowNo, c.reviewer_notes + 1).setValue('Telegram: ' + body.description);
    }
  });
}

function sendPost_(chat, r, c, product, p) {
  const format = String(r[c.format] || 'text').toLowerCase();
  const disclosure = '<i>' + esc_(r[c.affiliate_disclosure]) + '</i>';

  if (format === 'poll') {
    const options = String(r[c.body_copy]).split('\n').map(s => s.trim()).filter(Boolean).slice(0, 10);
    return tg_('sendPoll', { chat_id: chat, question: String(r[c.headline]).slice(0, 300), options: options, is_anonymous: true });
  }

  const link = r[c.destination_url] || productLink_(p, product, r[c.content_id]);
  const slug = product ? CATEGORY_SLUG[product[p.col.category]] : '';
  const kb = [[[r[c.cta] || 'Details dekhein', link]]];
  if (slug) kb.push([['Is category mein aur', utm_(siteUrl_() + '/category/' + slug, r[c.content_id])],
                     ['Buying guides', utm_(siteUrl_() + '/guides', r[c.content_id])]]);
  const text = ['<b>' + esc_(r[c.headline]) + '</b>', '', esc_(r[c.body_copy]), '', disclosure].join('\n');

  const image = (String(r[c.reviewer_notes]).match(/image:\s*(https:\/\/\S+)/) || [])[1];
  if (format === 'photo' && image) {
    return tg_('sendPhoto', { chat_id: chat, photo: image, caption: text.slice(0, 1024), parse_mode: 'HTML', reply_markup: buttons_(kb) });
  }
  return tg_('sendMessage', { chat_id: chat, text: text, parse_mode: 'HTML', reply_markup: buttons_(kb) });
}

function postUrl_(chat, id) {
  const handle = String(chat).replace(/^@/, '');
  // Private channel (-100...): link opens only for members.
  if (/^-100\d+$/.test(handle)) return 'https://t.me/c/' + handle.slice(4) + '/' + id;
  return /^-?\d+$/.test(handle) ? '' : 'https://t.me/' + handle + '/' + id;
}

/**
 * For a private channel (no @handle). Before connecting bot replies:
 * add the bot as channel admin, post any message in the channel, then run this.
 * It saves the channel's ID as TELEGRAM_CHAT_ID.
 */
function findChannelId() {
  tg_('deleteWebhook', {}); // getUpdates does not work while a webhook is set
  const res = tg_('getUpdates', { allowed_updates: ['channel_post', 'my_chat_member'] });
  const chats = {};
  (res.result || []).forEach(u => {
    const chat = (u.channel_post || (u.my_chat_member || {})).chat;
    if (chat && chat.type === 'channel') chats[chat.id] = chat.title;
  });
  const ids = Object.keys(chats);
  const ui = SpreadsheetApp.getUi();
  if (!ids.length) {
    return ui.alert('No channel found. Make the bot an admin of the channel, post any message there, then try again.');
  }
  const id = ids.find(i => /parakh/i.test(chats[i])) || ids[0];
  PropertiesService.getScriptProperties().setProperty('TELEGRAM_CHAT_ID', id);
  ui.alert('Saved channel "' + chats[id] + '" (' + id + ') as TELEGRAM_CHAT_ID. Now click Parakh > Connect bot replies.');
}

/** Daily round-up: one post listing up to 5 products posted in the last 7 days. */
function postDailyDigest() {
  const chat = PropertiesService.getScriptProperties().getProperty('TELEGRAM_CHAT_ID');
  const hour = setting_('telegram_digest_hour');
  if (!chat || (!DIGEST_FORCE && (hour === '' || istHour_() !== Number(hour)))) return;
  const q = table_('ContentQueue');
  const c = q.col;
  const today = istDay_();
  if (q.rows.some(r => r[c.format] === 'digest' && r[c.published_at] && istDay_(new Date(r[c.published_at])) === today)) return;

  const weekAgo = Date.now() - 7 * 864e5;
  const recent = q.rows.filter(r => r[c.platform] === 'telegram' && r[c.status] === 'posted' &&
    r[c.format] !== 'digest' && r[c.published_at] && new Date(r[c.published_at]).getTime() > weekAgo).slice(-5);
  if (!recent.length) return;

  const lines = recent.map((r, i) => (i + 1) + '. ' + esc_(r[c.headline]) +
    (r[c.post_url] ? ' - <a href="' + esc_(r[c.post_url]) + '">post</a>' : ''));
  const text = '<b>Is hafte ki Parakh picks</b>\n\n' + lines.join('\n') + '\n\n<i>Ad. ' + esc_(setting_('affiliate_disclosure')) + '</i>';
  const body = tg_('sendMessage', { chat_id: chat, text: text, parse_mode: 'HTML',
    reply_markup: buttons_([[['Website par sab dekhein', utm_(siteUrl_() + '/', 'digest-' + today)]]]) });
  if (body.ok) {
    const row = new Array(q.head.length).fill('');
    row[c.content_id] = 'DIGEST-' + today; row[c.platform] = 'telegram'; row[c.format] = 'digest';
    row[c.headline] = 'Daily round-up'; row[c.status] = 'posted'; row[c.published_at] = new Date();
    row[c.post_url] = postUrl_(chat, body.result.message_id);
    q.sh.appendRow(row);
  }
}

function postDailyDigestNow() {
  DIGEST_FORCE = true;
  try { postDailyDigest(); } finally { DIGEST_FORCE = false; }
}
var DIGEST_FORCE = false;

/** Posts the channel welcome message and pins it. Run once from the menu. */
function postWelcomeAndPin() {
  const chat = PropertiesService.getScriptProperties().getProperty('TELEGRAM_CHAT_ID');
  const text = '<b>Welcome to ' + esc_(setting_('brand_name') || 'Parakh') + '!</b>\n\n' +
    'Gadgets, home essentials aur work-from-home ke useful finds, with tips on what to check before you buy.\n\n' +
    'Bot se poochhein: @PuchoParakhBot (/tech /home /wfh /search /guides)\n\n<i>' + esc_(setting_('affiliate_disclosure')) + '</i>';
  const body = tg_('sendMessage', { chat_id: chat, text: text, parse_mode: 'HTML',
    reply_markup: buttons_([[['Website', utm_(siteUrl_() + '/', 'welcome')], ['Buying guides', utm_(siteUrl_() + '/guides', 'welcome')]]]) });
  if (!body.ok) return alert_('Welcome message not posted. Telegram said: ' + body.description + '\n\nClick Parakh > Check setup to find the cause.');
  const pin = tg_('pinChatMessage', { chat_id: chat, message_id: body.result.message_id, disable_notification: true });
  alert_(pin.ok ? 'Welcome message posted and pinned.' : 'Welcome message posted, but not pinned: give the bot the Pin messages right, or pin it yourself.');
}

function alert_(msg) {
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { Logger.log(msg); }
}

/** Tests every part of the Telegram setup and explains any problem in plain words. */
function checkSetup() {
  const props = PropertiesService.getScriptProperties();
  const out = [];
  const token = props.getProperty('TELEGRAM_BOT_TOKEN');
  const chat = props.getProperty('TELEGRAM_CHAT_ID');
  if (!token) return alert_('Problem: TELEGRAM_BOT_TOKEN is missing in Project Settings > Script properties (check the spelling).');

  const me = tg_('getMe', {});
  if (!me.ok) return alert_('Problem: the bot token is wrong (' + me.description + '). Copy it again from @BotFather.');
  out.push('OK  Bot token works: @' + me.result.username);

  if (!chat) out.push('PROBLEM  TELEGRAM_CHAT_ID is missing. Add @puchoparakh in Script properties.');
  else {
    const member = tg_('getChatMember', { chat_id: chat, user_id: me.result.id });
    if (!member.ok) out.push('PROBLEM  Cannot reach channel ' + chat + ': ' + member.description + '. Check the spelling, and that the bot is added to the channel.');
    else if (member.result.status !== 'administrator') out.push('PROBLEM  The bot is in ' + chat + ' but is not an admin. Make it an admin with Post messages on.');
    else {
      out.push('OK  Bot is admin of ' + chat);
      if (member.result.can_post_messages === false) out.push('PROBLEM  Turn on Post messages in the bot\'s admin rights.');
    }
  }

  const polling = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'pollTelegram');
  const info = tg_('getWebhookInfo', {}).result || {};
  if (polling && !info.url) out.push('OK  Bot replies are on (checks every minute)');
  else if (polling && info.url) out.push('NOTE  An old web address is connected; it is removed automatically within a minute.');
  else out.push('PROBLEM  Bot replies are off. Click Parakh > Connect bot replies.');
  out.push(props.getProperty('OWNER_CHAT_ID') ? 'OK  You are set as owner' : 'TO DO  Send /claim to the bot (after bot replies work).');
  out.push('OK  Website reads approved products from the sheet on every visit');
  out.push(setting_('amazon_tracking_id') ? 'OK  Tracking ID: ' + setting_('amazon_tracking_id') : 'PROBLEM  amazon_tracking_id is empty in Settings.');
  out.push(ScriptApp.getProjectTriggers().length ? 'OK  Automatic runs are on (' + ScriptApp.getProjectTriggers().length + ')' : 'TO DO  Click Parakh > Set up automatic runs.');
  alert_(out.join('\n'));
}

/* ---------- 3b. Telegram: bot that replies to people ---------- */

/**
 * Replies are on after Parakh > Connect bot replies (simple mode, see pollTelegram).
 * Optional faster mode: deploy as a web app and run setTelegramWebhook(),
 * but then remove the pollTelegram trigger.
 *
 * Commands people can use in a private chat with the bot:
 *   /start /help        welcome and the command list
 *   /tech /home /wfh    approved products in that category
 *   /latest             last 5 products posted to the channel
 *   /search <word>      search approved products
 *   /guides             buying guides on the website
 *   /about /disclosure  how the site works and the affiliate disclosure
 *   /subscribe /unsubscribe   daily round-up by private message (stored in Script properties)
 */

const BOT_COMMANDS = [
  ['start', 'Welcome and help'], ['tech', 'Tech & Gadgets picks'], ['home', 'Home & Kitchen picks'],
  ['wfh', 'Work From Home picks'], ['latest', 'Latest posts'], ['search', 'Search: /search mouse'],
  ['guides', 'Buying guides'], ['subscribe', 'Get the daily round-up'], ['unsubscribe', 'Stop the daily round-up'],
  ['about', 'How we pick products'], ['disclosure', 'Affiliate disclosure'],
];

function setTelegramWebhook() {
  const props0 = PropertiesService.getScriptProperties();
  const base = props0.getProperty('WEBAPP_URL') || ScriptApp.getService().getUrl();
  if (!base || !/\/exec$/.test(base)) {
    return alert_('Bot replies not connected.\n\nCopy the Web app URL (it ends in /exec) from Deploy > Manage deployments, ' +
      'add it in Project Settings > Script properties as WEBAPP_URL, then click Connect bot replies again.');
  }
  // Secret key in the URL: only Telegram knows it, so nobody else can trigger the script.
  const props = PropertiesService.getScriptProperties();
  let key = props.getProperty('WEBHOOK_KEY');
  if (!key) { key = Utilities.getUuid().replace(/-/g, ''); props.setProperty('WEBHOOK_KEY', key); }
  const url = base + '?key=' + key;
  const hook = tg_('setWebhook', { url: url, drop_pending_updates: true, allowed_updates: ['message', 'callback_query'] });
  tg_('setMyCommands', { commands: BOT_COMMANDS.map(c => ({ command: c[0], description: c[1] })) });
  alert_(hook.ok ? 'Bot replies connected. Send /start to the bot to test.' : 'Telegram said: ' + hook.description);
}

/**
 * Simple mode (default): every minute the script asks Telegram for new messages
 * and answers them. No web app or public address needed. Replies take up to a minute.
 */
function pollTelegram() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('TELEGRAM_BOT_TOKEN')) return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const offset = Number(props.getProperty('UPDATE_OFFSET') || 0);
    let res = tg_('getUpdates', { offset: offset, timeout: 0, allowed_updates: ['message', 'callback_query'] });
    if (!res.ok && res.error_code === 409) { // a web address is still connected: remove it
      tg_('deleteWebhook', {});
      res = tg_('getUpdates', { offset: offset, timeout: 0, allowed_updates: ['message', 'callback_query'] });
    }
    if (!res.ok) return console.error('getUpdates: ' + res.description);
    res.result.forEach(update => {
      props.setProperty('UPDATE_OFFSET', String(update.update_id + 1));
      try {
        if (update.callback_query) handleApprovalTap_(update.callback_query);
        else if (update.message && update.message.text && update.message.chat.type === 'private') reply_(update.message);
      } catch (err) { console.error(err); }
    });
  } finally {
    lock.releaseLock();
  }
}

/** Turns on simple-mode bot replies and sets the bot's command list. */
function connectBotReplies() {
  tg_('deleteWebhook', {});
  tg_('setMyCommands', { commands: BOT_COMMANDS.map(c => ({ command: c[0], description: c[1] })) });
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'pollTelegram')) {
    ScriptApp.newTrigger('pollTelegram').timeBased().everyMinutes(1).create();
  }
  pollTelegram();
  alert_('Bot replies are on. Send /start to the bot; it answers within a minute.');
}

function doPost(e) {
  try {
    const key = PropertiesService.getScriptProperties().getProperty('WEBHOOK_KEY');
    if (!key || !e.parameter || e.parameter.key !== key) return ContentService.createTextOutput('ok');
    const update = JSON.parse(e.postData.contents);
    const cache = CacheService.getScriptCache();
    if (cache.get('u' + update.update_id)) return ContentService.createTextOutput('ok'); // Telegram may resend
    cache.put('u' + update.update_id, '1', 21600);
    if (update.callback_query) handleApprovalTap_(update.callback_query);
    else if (update.message && update.message.text && update.message.chat.type === 'private') reply_(update.message);
  } catch (err) {
    console.error(err);
  }
  return ContentService.createTextOutput('ok');
}

function reply_(msg) {
  const chat = msg.chat.id;
  const [cmdRaw, ...rest] = msg.text.trim().split(/\s+/);
  const cmd = cmdRaw.toLowerCase().replace(/@.*$/, '');
  const arg = rest.join(' ');
  const send = (text, kb) => tg_('sendMessage', { chat_id: chat, text: text, parse_mode: 'HTML',
    disable_web_page_preview: true, reply_markup: kb ? buttons_(kb) : undefined });
  const disclosure = '\n\n<i>' + esc_(setting_('affiliate_disclosure')) + '</i>';
  const brand = esc_(setting_('brand_name') || 'Parakh');

  const categoryCmd = { '/tech': 'Tech & Gadgets', '/home': 'Home & Kitchen', '/wfh': 'Work From Home' };
  if (categoryCmd[cmd]) return sendProducts_(send, live_().filter(r => r.category === categoryCmd[cmd]), categoryCmd[cmd], disclosure);

  switch (cmd) {
    case '/start':
    case '/help':
      return send('<b>Namaste! ' + brand + ' bot mein swagat hai.</b>\n\n' +
        BOT_COMMANDS.slice(1).map(c => '/' + c[0] + ' - ' + c[1]).join('\n'),
        [[['Tech', utm_(siteUrl_() + '/category/tech-gadgets', 'bot')], ['Home', utm_(siteUrl_() + '/category/home-kitchen', 'bot')], ['WFH', utm_(siteUrl_() + '/category/work-from-home', 'bot')]]]
          .concat(setting_('telegram_channel_link') ? [[['Parakh channel join karein', setting_('telegram_channel_link')]]] : []));
    case '/search':
      if (!arg) return send('Kya dhoondhna hai? Example: /search mouse');
      return sendProducts_(send, live_().filter(r => (r.name + ' ' + r.angle + ' ' + r.buyer).toLowerCase().includes(arg.toLowerCase())), 'Search: ' + esc_(arg), disclosure);
    case '/latest': {
      const q = table_('ContentQueue');
      const posted = q.rows.filter(r => r[q.col.status] === 'posted' && r[q.col.format] !== 'digest').slice(-5).reverse();
      if (!posted.length) return send('Abhi koi post nahi hai. Jaldi aa rahe hain!');
      return send('<b>Latest finds</b>\n\n' + posted.map((r, i) => (i + 1) + '. ' + esc_(r[q.col.headline]) +
        (r[q.col.post_url] ? ' - <a href="' + esc_(r[q.col.post_url]) + '">dekhein</a>' : '')).join('\n') + disclosure);
    }
    case '/guides':
      return send('<b>Buying guides</b>\nKharidne se pehle kya check karein:', [[['Sab guides', utm_(siteUrl_() + '/guides', 'bot')]]]);
    case '/about':
      return send(brand + ' rozmarra ki zarooraton ke liye products chunta hai aur batata hai kiske liye sahi hain. Hum fake deals ya ratings nahi likhte.',
        [[['About us', utm_(siteUrl_() + '/about', 'bot')]]]);
    case '/disclosure':
      return send(esc_(setting_('affiliate_disclosure')), [[['Full disclosure', siteUrl_() + '/affiliate-disclosure.html']]]);
    case '/claim': {
      const props = PropertiesService.getScriptProperties();
      if (props.getProperty('OWNER_CHAT_ID')) return send('Is bot ka owner pehle se set hai.');
      props.setProperty('OWNER_CHAT_ID', String(msg.from.id));
      return send('Done. Ab approval requests aapko yahan milenge.');
    }
    case '/subscribe':
      setSubscriber_(chat, true);
      return send('Done! Roz ka round-up aapko yahan milega. Band karne ke liye /unsubscribe');
    case '/unsubscribe':
      setSubscriber_(chat, false);
      return send('Round-up band kar diya. Wapas chalu karne ke liye /subscribe');
    default:
      return send('Ye command samajh nahi aaya. /help dekhein.');
  }
}

function live_() {
  const p = table_('Products');
  const c = p.col;
  return p.rows
    .filter(r => r[c.approval_status] === 'approved' && r[c.special_link])
    .map(r => ({ row: r, p: p, id: r[c.product_id], name: r[c.product_name], category: r[c.category],
                 buyer: r[c.intended_buyer], angle: r[c.editorial_angle] }));
}

function sendProducts_(send, items, title, disclosure) {
  if (!items.length) return send('<b>' + title + '</b>\nAbhi is mein koi product nahi hai. /help dekhein.');
  const top = items.slice(0, 5);
  const text = '<b>' + title + '</b>\n\n' + top.map((x, i) => (i + 1) + '. <b>' + esc_(x.name) + '</b>\n' +
    esc_(x.angle) + (x.buyer ? '\nKiske liye: ' + esc_(x.buyer) : '')).join('\n\n') + disclosure;
  return send(text, top.map((x, i) => [[(i + 1) + '. Details', productLink_(x.p, x.row, 'bot-' + x.id)]]));
}

function setSubscriber_(chat, on) {
  const props = PropertiesService.getScriptProperties();
  const subs = new Set(JSON.parse(props.getProperty('SUBSCRIBERS') || '[]'));
  on ? subs.add(chat) : subs.delete(chat);
  props.setProperty('SUBSCRIBERS', JSON.stringify([...subs]));
}

/** Sends the round-up to people who used /subscribe. Runs after the channel digest. */
function sendSubscriberDigest() {
  const hour = setting_('telegram_digest_hour');
  if (hour === '' || istHour_() !== Number(hour)) return;
  const subs = JSON.parse(PropertiesService.getScriptProperties().getProperty('SUBSCRIBERS') || '[]');
  if (!subs.length) return;
  const items = live_().slice(-3);
  if (!items.length) return;
  const text = '<b>Aaj ki Parakh picks</b>\n\n' + items.map((x, i) => (i + 1) + '. ' + esc_(x.name) + ' - ' + esc_(x.angle)).join('\n') +
    '\n\n<i>' + esc_(setting_('affiliate_disclosure')) + '</i>\nBand karne ke liye /unsubscribe';
  const kb = buttons_(items.map((x, i) => [[(i + 1) + '. Details', productLink_(x.p, x.row, 'sub-' + x.id)]]));
  subs.forEach(chat => { tg_('sendMessage', { chat_id: chat, text: text, parse_mode: 'HTML', reply_markup: kb }); Utilities.sleep(60); });
}

function esc_(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/* ---------- 3c. One-tap approval on Telegram ---------- */

/**
 * Products that are ready (ASIN + affiliate link, status research) are sent to you
 * once, with Approve / Reject buttons. Send /claim to the bot first so it knows you.
 * Set auto_approve to TRUE in Settings to skip the tap.
 */
function requestApprovals() {
  checkProducts();
  const p = table_('Products');
  const c = p.col;
  const owner = PropertiesService.getScriptProperties().getProperty('OWNER_CHAT_ID');
  // manual_approval_required (TRUE by default) overrides auto_approve.
  const manual = String(setting_('manual_approval_required')).toUpperCase() !== 'FALSE';
  const auto = !manual && String(setting_('auto_approve')).toUpperCase() === 'TRUE';

  p.rows.forEach((r, i) => {
    const id = String(r[c.product_id]);
    if (!id.startsWith('SSI-') || r[c.approval_status] !== 'research') return;
    if (!r[c.asin] || !r[c.special_link]) return;
    if (auto) {
      setProductStatus_(id, 'approved', 'Auto-approved, not checked by hand', { verified: false });
      draftContentQueue(); rebuildWebsite_(); return;
    }
    if (!owner || String(r[c.notes]).indexOf('Approval asked') >= 0) return;

    const text = '<b>Naya product: ' + esc_(id) + '</b>\n' + esc_(r[c.product_name]) + '\n\n' +
      'Category: ' + esc_(r[c.category]) + '\nKiske liye: ' + esc_(r[c.intended_buyer]) + '\n' +
      'Angle: ' + esc_(r[c.editorial_angle]) + '\nSpecs: ' + esc_(r[c.key_specs_verified]) + '\n\n' +
      'Listing check karke approve karein.';
    const body = tg_('sendMessage', { chat_id: owner, text: text, parse_mode: 'HTML', reply_markup: {
      inline_keyboard: [
        [{ text: 'Amazon listing kholein', url: 'https://www.amazon.in/dp/' + r[c.asin] }],
        [{ text: 'Approve', callback_data: 'ap:' + id }, { text: 'Reject', callback_data: 'rj:' + id }],
      ] } });
    if (body.ok) p.sh.getRange(i + 2, c.notes + 1).setValue(appendNote_(r[c.notes], 'Approval asked ' + istDay_()));
  });
}

function handleApprovalTap_(cb) {
  const owner = PropertiesService.getScriptProperties().getProperty('OWNER_CHAT_ID');
  if (String(cb.from.id) !== String(owner)) {
    return tg_('answerCallbackQuery', { callback_query_id: cb.id, text: 'Sirf owner approve kar sakta hai.' });
  }
  const [action, id] = String(cb.data).split(':');
  const status = action === 'ap' ? 'approved' : 'rejected';
  const ok = setProductStatus_(id, status, (status === 'approved' ? 'Approved' : 'Rejected') + ' on Telegram');
  tg_('answerCallbackQuery', { callback_query_id: cb.id, text: ok ? id + ' ' + status : 'Product nahi mila' });
  tg_('editMessageReplyMarkup', { chat_id: cb.message.chat.id, message_id: cb.message.message_id,
    reply_markup: { inline_keyboard: [[{ text: status === 'approved' ? 'Approved - post queue mein' : 'Rejected', callback_data: 'done' }]] } });
  if (ok && status === 'approved') { draftContentQueue(); rebuildWebsite_(); }
}

/**
 * Asks Netlify to rebuild the website so newly approved products (with your
 * affiliate links) appear on it. Needs Script property NETLIFY_BUILD_HOOK.
 */
function rebuildWebsite_() {
  const hook = PropertiesService.getScriptProperties().getProperty('NETLIFY_BUILD_HOOK');
  if (!hook) return false;
  const res = UrlFetchApp.fetch(hook, { method: 'post', payload: '{}', contentType: 'application/json', muteHttpExceptions: true });
  return res.getResponseCode() < 300;
}

function rebuildWebsiteNow() {
  alert_(rebuildWebsite_() ? 'Website rebuild started. Approved products appear in about 2 minutes.'
    : 'Not needed: the website already reads approved products from the sheet on every visit.');
}

// verified: false (auto_approve) leaves last_verified_at empty, so the website
// doesn't show a "Checked" date for a listing nobody looked at.
function setProductStatus_(id, status, note, opts) {
  const verified = !opts || opts.verified !== false;
  const p = table_('Products');
  const c = p.col;
  const i = p.rows.findIndex(r => r[c.product_id] === id);
  if (i < 0) return false;
  const rowNo = i + 2;
  p.sh.getRange(rowNo, c.approval_status + 1).setValue(status);
  p.sh.getRange(rowNo, c.notes + 1).setValue(appendNote_(p.rows[i][c.notes], note + ' ' + istDay_()));
  if (status === 'approved') {
    p.sh.getRange(rowNo, c.disclosure_included + 1).setValue('Yes');
    if (verified) p.sh.getRange(rowNo, c.last_verified_at + 1).setValue(istDay_());
  }
  return true;
}

/* ---------- 4. Weekly report email ---------- */

function emailWeeklyReport() {
  SpreadsheetApp.flush();
  const rows = sheet_('Report').getRange('A4:B21').getDisplayValues().filter(r => r[0]);
  const html = '<h3>Parakh - weekly product report</h3><table cellpadding="4">' +
    rows.map(r => '<tr><td>' + esc_(r[0]) + '</td><td><b>' + esc_(r[1]) + '</b></td></tr>').join('') +
    '</table><p><a href="' + SpreadsheetApp.getActive().getUrl() + '">Open the sheet</a></p>';
  MailApp.sendEmail({
    to: Session.getEffectiveUser().getEmail(),
    subject: 'Parakh - weekly product report',
    htmlBody: html,
  });
}
