const CACHE = 'captain-rogers-phaser-7';
const languages = ['en', 'es', 'pt', 'tr', 'cs', 'ja'];
const localized = ['gameover-best', 'gameover-highscore', 'gameover-score',
	'screen-gamecompleted', 'screen-gameover-asteroid', 'screen-gameover-mine',
	'screen-gameover-offscreen', 'screen-howto', 'screen-pause', 'screen-story',
	'ui-score', 'ui-shield', 'button-back', 'button-continue', 'button-restart', 'button-start'];
const images = ['deepspace', 'stars', 'cover-logo', 'cover-title', 'cover-ship',
	'button-blackmoon', 'button-enclave', 'button-facebook', 'button-pause',
	'button-audio', 'button-bomb', 'bomb', 'shield', 'mine', 'player', 'star',
	'asteroid-explosion', 'player-explosion', 'asteroid-16', 'asteroid-21',
	'asteroid-32', 'asteroid-42', 'asteroid-47', 'screen-rotate'];
const audio = ['asteroid-hit', 'bonus-collect', 'button-click', 'player-engines',
	'player-explosion', 'shield-collect', 'theme-music'];
const assets = ['./', 'index.html', 'favicon.png', 'vendor/phaser.min.js', 'src/game.js', 'media/telemarines.font.png',
	...images.map(name => `media/img/${name}.png`),
	...languages.flatMap(lang => localized.map(name => `media/img/lang/${lang}/${name}.png`)),
	...audio.flatMap(name => [`media/audio/${name}.ogg`, `media/audio/${name}.mp3`])];

self.addEventListener('install', event => {
	event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(assets)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
	event.waitUntil(caches.keys().then(keys => Promise.all(
		keys.filter(key => key.startsWith('captain-rogers-phaser-') && key !== CACHE)
			.map(key => caches.delete(key))
	)).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
	if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
	event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request)));
});
