/* Captain Rogers: Asteroid Belt of Sirius. Original game by Andrzej Mazur. */
(() => {
	'use strict';

	const WIDTH = 480;
	const HEIGHT = 320;
	const STEP = 1000 / 30;
	const languages = ['en', 'es', 'pt', 'tr', 'cs', 'ja'];
	const language = (navigator.language || 'en').toLowerCase().split('-')[0];
	const lang = languages.includes(language) ? language : 'en';
	const sizes = {
		en: [100, 150], es: [105, 168], pt: [105, 170],
		tr: [102, 143], cs: [92, 150], ja: [83, 146]
	};
	const asteroidSizes = [16, 21, 32, 42, 47];
	const damage = [10, 10, 20, 30, 30];

	function readStorage(key, fallback) {
		try {
			const value = localStorage.getItem(key);
			return value === null ? fallback : JSON.parse(value);
		} catch (error) {
			console.warn('Unable to read saved game data:', error);
			return fallback;
		}
	}

	function writeStorage(key, value) {
		try {
			localStorage.setItem(key, JSON.stringify(value));
		} catch (error) {
			console.warn('Unable to save game data:', error);
		}
	}

	class Rogers extends Phaser.Scene {
		constructor() {
			super('rogers');
		}

		preload() {
			const images = ['deepspace', 'stars', 'cover-logo', 'cover-title', 'cover-ship',
				'button-blackmoon', 'button-enclave', 'button-facebook', 'button-pause',
				'bomb', 'shield', 'mine'];
			for (const image of images) this.load.image(image, `media/img/${image}.png`);
			this.load.image('score-font', 'media/telemarines.font.png');
			for (const image of ['gameover-best', 'gameover-highscore', 'gameover-score',
				'screen-gamecompleted', 'screen-gameover-asteroid', 'screen-gameover-mine',
				'screen-gameover-offscreen', 'screen-howto', 'screen-pause', 'screen-story',
				'ui-score', 'button-back', 'button-continue', 'button-restart', 'button-start']) {
				this.load.image(image, `media/img/lang/${lang}/${image}.png`);
			}
			const sheet = (name, width, height, path = `media/img/${name}.png`) =>
				this.load.spritesheet(name, path, { frameWidth: width, frameHeight: height });
			sheet('ui-shield', sizes[lang][0], 20, `media/img/lang/${lang}/ui-shield.png`);
			sheet('button-audio', 42, 44);
			sheet('button-bomb', 42, 44);
			sheet('player', 82, 74);
			sheet('star', 26, 26);
			sheet('asteroid-explosion', 93, 96);
			sheet('player-explosion', 174, 208);
			for (const size of asteroidSizes) sheet(`asteroid-${size}`, size, size);
			for (const audio of ['asteroid-hit', 'bonus-collect', 'button-click', 'player-engines',
				'player-explosion', 'shield-collect', 'theme-music']) {
				this.load.audio(audio, [`media/audio/${audio}.ogg`, `media/audio/${audio}.mp3`]);
			}
			this.load.on('loaderror', file => console.error('Unable to load game asset:', file.src));
		}

		create() {
			this.audioEnabled = readStorage('rogers-audio', false) === true;
			this.highscore = Number(readStorage('rogers-highscore', 0)) || 0;
			this.loadFontMetrics();
			this.music = this.sound.add('theme-music', { loop: true, volume: 0.7 });
			this.keys = this.input.keyboard.addKeys('UP,ENTER,SPACE,H,P,B,C');
			this.input.on('pointerdown', () => { if (this.state === 'play') this.thrust = true; });
			this.input.on('pointerup', () => { this.thrust = false; });
			this.input.on('pointerupoutside', () => { this.thrust = false; });
			document.addEventListener('visibilitychange', () => {
				if (document.hidden) {
					this.music.pause();
					if (this.state === 'play') this.pauseGame();
				} else if (this.audioEnabled && this.music.isPaused) {
					this.music.resume();
				}
			});
			this.showMenu();
		}

		playSound(name) {
			if (this.audioEnabled) this.sound.play(name);
		}

		startMusic() {
			if (!this.audioEnabled) return;
			if (this.music.isPaused) this.music.resume();
			else if (!this.music.isPlaying) this.music.play();
		}

		image(key, x, y, parent) {
			const image = this.add.image(x, y, key).setOrigin(0);
			if (parent) parent.add(image);
			return image;
		}

		button(key, x, y, action, parent, frame) {
			const button = this.add.image(x, y, key, frame).setOrigin(0).setInteractive({ useHandCursor: true });
			if (parent) parent.add(button);
			button.on('pointerdown', (pointer, localX, localY, event) => {
				event.stopPropagation();
				this.thrust = false;
				this.playSound('button-click');
				action();
			});
			return button;
		}

		audioButton(x, y, parent) {
			const button = this.button('button-audio', x, y, () => {
				this.audioEnabled = !this.audioEnabled;
				writeStorage('rogers-audio', this.audioEnabled);
				button.setFrame(this.audioEnabled ? 0 : 1);
				if (this.audioEnabled) {
					this.startMusic();
					this.playSound('button-click');
				} else this.music.pause();
			}, parent, this.audioEnabled ? 0 : 1);
			return button;
		}

		clear(state) {
			this.children.removeAll(true);
			this.state = state;
			this.thrust = false;
		}

		background(parent) {
			const space = this.add.tileSprite(0, 0, WIDTH, HEIGHT, 'deepspace').setOrigin(0);
			const stars = this.add.tileSprite(0, 0, WIDTH, HEIGHT, 'stars').setOrigin(0);
			if (parent) parent.add([space, stars]);
			this.space = space;
			this.stars = stars;
		}

		loadFontMetrics() {
			const texture = this.textures.get('score-font');
			const image = texture.getSourceImage();
			const canvas = document.createElement('canvas');
			canvas.width = image.width;
			canvas.height = image.height;
			const context = canvas.getContext('2d');
			context.drawImage(image, 0, 0);
			const pixels = context.getImageData(0, image.height - 1, image.width, 1).data;
			this.fontWidths = [];
			let start = -1;
			for (let x = 0; x <= image.width; x++) {
				if (x < image.width && pixels[x * 4 + 3] > 127) {
					if (start < 0) start = x;
				} else if (start >= 0) {
					const index = this.fontWidths.length;
					this.fontWidths.push(x - start);
					texture.add(String(index + 32), 0, start, 0, x - start, image.height - 1);
					start = -1;
				}
			}
		}

		setScoreText(container, value) {
			container.removeAll(true);
			const chars = String(value).split('');
			const width = chars.reduce((sum, char) => sum + this.fontWidths[char.charCodeAt(0) - 32] + 1, 0);
			let x = container.align === 'center' ? -width / 2 : -width;
			for (const char of chars) {
				const code = char.charCodeAt(0);
				container.add(this.add.image(x, 0, 'score-font', String(code)).setOrigin(0));
				x += this.fontWidths[code - 32] + 1;
			}
		}

		scoreText(value, x, y, align = 'right', parent) {
			const text = this.add.container(x, y);
			text.align = align;
			if (parent) parent.add(text);
			this.setScoreText(text, value);
			return text;
		}

		showMenu() {
			this.clear('menu');
			this.background();
			this.button('button-start', 287, 250, () => this.showStory());
			this.button('button-enclave', 55, 10, () => { window.location.href = 'https://enclavegames.com'; });
			this.button('button-blackmoon', 10, 10, () => { window.location.href = 'http://blackmoondev.com'; });
			this.button('button-facebook', 404, 10, () => { window.location.href = 'https://www.facebook.com/CaptainRogersChronicles'; });
			this.audioButton(350, 10);
			this.menuShip = this.image('cover-ship', -30, 105);
			this.image('cover-logo', 171.5, 10);
			this.image('cover-title', 203.5, 100);
			this.image('gameover-best', 10, 260);
			this.scoreText(this.highscore, 70, 292, 'center');
			this.menuTime = 0;
		}

		showStory() {
			this.clear('story');
			this.image('screen-story', 0, 0);
			this.button('button-continue', 338, 267, () => this.showHowTo());
		}

		showHowTo() {
			this.clear('howto');
			this.image('screen-howto', 0, 0);
			this.button('button-continue', 338, 267, () => this.startGame());
		}

		startGame() {
			this.clear('play');
			this.startMusic();
			this.world = this.add.container(0, 0);
			this.background(this.world);
			this.player = this.add.sprite(20, 42, 'player', 7).setOrigin(0);
			this.world.add(this.player);
			this.playerY = 72;
			this.velocityY = 0;
			this.health = 100;
			this.score = 0;
			this.speed = 1.5;
			this.entities = [];
			this.effects = [];
			this.itemTable = [];
			this.spawnTimer = 0;
			this.elapsed = 0;
			this.accumulator = 0;
			this.engineTimer = 0;
			this.bombReady = true;
			this.hud = this.add.container(0, 0);
			this.shield = this.add.sprite(55, 5, 'ui-shield', 9).setOrigin(0);
			this.hud.add(this.shield);
			this.image('ui-score', 223, 5, this.hud);
			this.scoreLabel = this.scoreText(0, 368, 10, 'right', this.hud);
			this.button('button-pause', 381, 5, () => this.pauseGame(), this.hud);
			this.audioButton(433, 5, this.hud);
			this.bombButton = this.button('button-bomb', 5, 5, () => this.bomb(), this.hud, 0);
		}

		pauseGame() {
			if (this.state !== 'play') return;
			this.state = 'paused';
			this.thrust = false;
			this.world.setVisible(false);
			this.hud.setVisible(false);
			this.overlay = this.add.container(0, 0);
			this.image('screen-pause', 0, 0, this.overlay);
			this.button('button-restart', 10, 252, () => this.startGame(), this.overlay);
			this.button('button-back', 284, 252, () => this.showMenu(), this.overlay);
			const resume = this.add.zone(0, 0, WIDTH, 250).setOrigin(0).setInteractive();
			this.overlay.add(resume);
			resume.on('pointerdown', (pointer, x, y, event) => {
				event.stopPropagation();
				this.resumeGame();
			});
		}

		resumeGame() {
			if (this.state !== 'paused') return;
			this.overlay.destroy(true);
			this.world.setVisible(true);
			this.hud.setVisible(true);
			this.velocityY = 0;
			this.accumulator = 0;
			this.state = 'play';
		}

		bomb() {
			if (this.state !== 'play' || !this.bombReady) return;
			this.bombReady = false;
			this.bombButton.setFrame(1);
			this.playSound('asteroid-hit');
			for (const entity of this.entities) {
				if (entity.kind === 'asteroid') this.explosion(entity.sprite.x - 42, entity.sprite.y - 42, true);
				entity.sprite.destroy();
			}
			this.entities = [];
		}

		newItemTable() {
			this.itemTable = ['mine', 'star', 'shield', 'mine', 'star', 'shield', 'bomb',
				...Array(33).fill('asteroid')];
			Phaser.Utils.Array.Shuffle(this.itemTable);
		}

		spawn() {
			if (!this.itemTable.length) this.newItemTable();
			const kind = this.itemTable.pop();
			const index = Phaser.Math.Between(0, 4);
			const size = kind === 'asteroid' ? asteroidSizes[index] :
				kind === 'mine' ? 32 : kind === 'star' ? 26 : 28;
			const height = kind === 'bomb' || kind === 'shield' ? 23 : size;
			const key = kind === 'asteroid' ? `asteroid-${size}` : kind;
			const sprite = this.add.sprite(530, Math.min(Math.random() * HEIGHT, HEIGHT - height), key).setOrigin(0);
			this.world.add(sprite);
			this.entities.push({ kind, index, size, height, sprite,
				speed: this.speed + Math.random() * this.speed / 2 - Math.random() * this.speed / 2,
				direction: Math.random() < 0.5 ? -1 : 1, reverse: Math.random() < 0.5 });
		}

		explosion(x, y, bomb) {
			const sprite = this.add.sprite(x, y, 'asteroid-explosion', bomb ? 22 : 9).setOrigin(0);
			this.world.add(sprite);
			this.effects.push({ sprite, age: 0, bomb });
		}

		die(type, withExplosion) {
			if (this.state !== 'play') return;
			this.deathType = type;
			if (!withExplosion) {
				this.gameOver();
				return;
			}
			this.state = 'dying';
			this.player.setVisible(false);
			this.playSound('player-explosion');
			this.deathAge = 0;
			this.deathSprite = this.add.sprite(-30, this.playerY - 90, 'player-explosion', 1).setOrigin(0);
			this.world.add(this.deathSprite);
		}

		gameOver() {
			this.state = 'gameover';
			this.thrust = false;
			this.hud.iterate(child => {
				if (child.input) child.disableInteractive();
			});
			if (Math.floor(this.score) > this.highscore) {
				this.highscore = Math.floor(this.score);
				writeStorage('rogers-highscore', this.highscore);
				this.newHighscore = true;
			} else this.newHighscore = false;
			this.image(`screen-gameover-${this.deathType}`, 113, 56.5);
			this.image('gameover-score', 10, 80);
			this.image('gameover-best', 349, 80);
			this.scoreText(Math.floor(this.score), 115, 113);
			this.scoreText(this.highscore, 458, 112);
			if (this.newHighscore) this.image('gameover-highscore', 362, 142);
			this.button('button-restart', 10, 252, () => this.startGame());
			this.button('button-back', 284, 252, () => this.showMenu());
			this.audioButton(433, 5);
		}

		complete() {
			this.clear('completed');
			this.image('screen-gamecompleted', 0, 0);
			this.button('button-back', 284, 252, () => this.showMenu());
		}

		tick() {
			this.elapsed += STEP;
			this.speed += 0.0005;
			this.score += this.speed / 6;
			if (this.score >= 20000) { this.complete(); return; }
			const displayScore = Math.floor(this.score);
			if (displayScore !== this.displayScore) {
				this.displayScore = displayScore;
				this.setScoreText(this.scoreLabel, displayScore);
			}
			this.space.tilePositionX += 40 * this.speed / 30 / 5;
			this.stars.tilePositionX += 40 * this.speed / 30 / 2;
			const ascending = (this.keys.UP.isDown || this.thrust) && this.playerY > 0;
			if (ascending) {
				this.velocityY = -140;
				if (this.elapsed >= this.engineTimer) {
					this.playSound('player-engines');
					this.engineTimer = this.elapsed + 1000;
				}
			}
			this.velocityY += 350 / 30;
			this.velocityY -= Math.sign(this.velocityY) * Math.min(Math.abs(this.velocityY), 225 / 30);
			this.playerY += this.velocityY / 30;
			this.player.y = this.playerY - 30;
			const frame = Math.floor(this.elapsed / 25) % 12;
			const cycle = [0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1];
			this.player.setFrame(cycle[frame] + (ascending ? 0 : 7));
			if (this.playerY > 350) { this.die('offscreen', false); return; }
			this.spawnTimer += STEP;
			if (this.spawnTimer >= 1000) {
				this.spawnTimer -= 1000;
				for (let i = 0; i < Math.ceil(this.score / 1000); i++) this.spawn();
			}
			for (let i = this.entities.length - 1; i >= 0; i--) {
				const entity = this.entities[i];
				const sprite = entity.sprite;
				sprite.x -= entity.speed;
				if (entity.kind === 'mine') {
					if (sprite.y > HEIGHT - entity.height || sprite.y < 0) entity.direction *= -1;
					sprite.y += entity.direction;
				} else if (entity.kind === 'asteroid') {
					const frame = Math.floor(this.elapsed / 70) % 14;
					sprite.setFrame(entity.reverse ? 13 - frame : frame);
				} else if (entity.kind === 'star') sprite.setFrame(Math.floor(this.elapsed / 100) % 9);
				if (sprite.x < -50) {
					sprite.destroy();
					this.entities.splice(i, 1);
					continue;
				}
				if (sprite.x < 90 && sprite.x + entity.size > 40 &&
					sprite.y < this.playerY + 30 && sprite.y + entity.height > this.playerY) {
					if (entity.kind === 'asteroid') {
						this.health -= damage[entity.index];
						this.playSound('asteroid-hit');
						this.explosion(40, this.playerY - 40, false);
						if (this.health <= 0) this.die('asteroid', true);
						else this.shield.setFrame(this.health / 10 - 1);
					} else if (entity.kind === 'mine') this.die('mine', true);
					else if (entity.kind === 'star') { this.score += 200; this.playSound('bonus-collect'); }
					else if (entity.kind === 'shield') {
						this.health = Math.min(100, this.health + 20);
						this.shield.setFrame(this.health / 10 - 1);
						this.playSound('shield-collect');
					} else {
						this.bombReady = true;
						this.bombButton.setFrame(0);
						this.playSound('shield-collect');
					}
					sprite.destroy();
					this.entities.splice(i, 1);
					if (this.state !== 'play') return;
				}
			}
			for (let i = this.effects.length - 1; i >= 0; i--) {
				const effect = this.effects[i];
				effect.age += STEP;
				if (effect.age >= 300) {
					effect.sprite.destroy();
					this.effects.splice(i, 1);
				} else effect.sprite.setFrame(Math.max(0, (effect.bomb ? 22 : 9) - Math.floor(effect.age / 30)));
			}
		}

		update(time, delta) {
			const pressed = {};
			for (const key of ['ENTER', 'SPACE', 'H', 'P', 'B', 'C']) {
				pressed[key] = Phaser.Input.Keyboard.JustDown(this.keys[key]);
			}
			if (this.state === 'menu') {
				if (pressed.ENTER || pressed.SPACE) { this.startMusic(); this.showStory(); return; }
				if (pressed.H) { this.showHowTo(); return; }
				this.menuTime += delta;
				this.space.tilePositionX += delta * 40 / 1000 / 5;
				this.stars.tilePositionX += delta * 40 / 1000 / 2;
				this.menuShip.y = 105 + Math.abs((this.menuTime / 100 % 60) - 30);
			} else if (this.state === 'story' || this.state === 'howto') {
				if (pressed.ENTER || pressed.SPACE) {
					if (this.state === 'story') this.showHowTo(); else this.startGame();
				} else if (this.state === 'howto' && pressed.H) this.showMenu();
			} else if (this.state === 'paused') {
				if (pressed.P) this.resumeGame();
			} else if (this.state === 'dying') {
				this.deathAge += delta;
				this.deathSprite.setFrame(this.deathAge < 780 ? Math.min(26, 1 + Math.floor(this.deathAge / 30)) : 0);
				if (this.deathAge >= 1500) this.gameOver();
			} else if (this.state === 'play') {
				if (pressed.ENTER) { this.startGame(); return; }
				if (pressed.P) { this.pauseGame(); return; }
				if (pressed.B) this.bomb();
				if (pressed.C) { this.bombReady = true; this.bombButton.setFrame(0); this.health = 100; this.shield.setFrame(9); }
				this.accumulator += Math.min(delta, 100);
				while (this.accumulator >= STEP && this.state === 'play') {
					this.tick();
					this.accumulator -= STEP;
				}
			}
		}
	}

	window.rogersGame = new Phaser.Game({
		type: Phaser.AUTO,
		parent: 'game',
		width: WIDTH,
		height: HEIGHT,
		backgroundColor: '#000000',
		pixelArt: true,
		scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
		scene: Rogers
	});

	if ('serviceWorker' in navigator) {
		navigator.serviceWorker.register('./service-worker.js').catch(error => {
			console.error('Unable to register offline support:', error);
		});
	}
})();
