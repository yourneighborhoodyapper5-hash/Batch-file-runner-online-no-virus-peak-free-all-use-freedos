(window.__orbitMain = function () {
  try {
    (function () {
      'use strict';
      var HOST_ID = 'orbit-video-host';
      var prevHost = document.getElementById(HOST_ID);
      if (prevHost && prevHost.__orbitClose) {
        prevHost.__orbitClose();
        return;
      }
      var API_KEY = 'AIzaSyC9ysONAYrZbgZtseymu6-DuU4jDjGkPPU';
      var API = 'https://www.googleapis.com/youtube/v3/';
      var PARTS = 'snippet,contentDetails,statistics,status';
      var REGION = ((navigator.language || 'en-US').split('-')[1] || 'US').toUpperCase();
      if (!/^[A-Z]{2}$/.test(REGION)) {
        REGION = 'US';
      }
      var CATS = [
        [
          '0',
          'Trending'
        ],
        [
          '10',
          'Music'
        ],
        [
          '20',
          'Gaming'
        ],
        [
          '24',
          'Entertainment'
        ],
        [
          '28',
          'Science & Tech'
        ],
        [
          '27',
          'Education'
        ],
        [
          '17',
          'Sports'
        ],
        [
          '25',
          'News'
        ],
        [
          '23',
          'Comedy'
        ],
        [
          '1',
          'Film'
        ],
        [
          '26',
          'How-to'
        ]
      ];
      var mem = {};
      var snap = {};
      var idbLoaded = false;
      var PER = {
        history: 1,
        later: 1,
        recent: 1,
        arc: 1
      };
      var profile = '';
      function fk(k) {
        return PER[k] && profile ? 'p_' + profile + '_' + k : k;
      }
      function load(k, d) {
        var f = fk(k);
        try {
          var s = window.localStorage.getItem('orbitvideo:' + f);
          return s ? JSON.parse(s) : d;
        } catch (e) {
          return f in mem ? mem[f] : d;
        }
      }
      function idb(cb) {
        try {
          var r = window.indexedDB.open('orbitvideo', 1);
          r.onupgradeneeded = function () {
            r.result.createObjectStore('kv');
          };
          r.onsuccess = function () {
            cb(r.result);
          };
          r.onerror = function () {
            cb(null);
          };
        } catch (e) {
          cb(null);
        }
      }
      function idbPut() {
        if (!idbLoaded) {
          return;
        }
        idb(function (db) {
          if (!db) {
            return;
          }
          try {
            var t = db.transaction('kv', 'readwrite');
            t.objectStore('kv').put(snap, 'snap');
            t.oncomplete = function () {
              db.close();
            };
          } catch (e) {
          }
        });
      }
      function save(k, v) {
        var f = fk(k);
        mem[f] = v;
        snap[f] = v;
        try {
          window.localStorage.setItem('orbitvideo:' + f, JSON.stringify(v));
        } catch (e) {
        }
        idbPut();
      }
      profile = load('profile', '');
      var profiles = load('profiles', [{
          id: '',
          n: 'Me'
        }]);
      if (!profiles.some(function (x) {
          return x.id === profile;
        })) {
        profile = '';
      }
      try {
        if (navigator.storage && navigator.storage.persist) {
          navigator.storage.persist().catch(function () {
          });
        }
      } catch (e) {
      }
      function blank() {
        return {
          items: [],
          token: '',
          loading: false,
          error: null,
          loaded: false,
          id: 0
        };
      }
      var S = {
        view: load('view', 'explore'),
        cat: load('cat', '0'),
        q: load('q', ''),
        lib: load('lib', 'later'),
        history: load('history', []),
        later: load('later', []),
        recent: load('recent', []),
        playing: null
      };
      var L = {
        explore: blank(),
        results: blank()
      };
      var vids = {};
      var player = null;
      var ytWait = null;
      var PLAYER_OPTIONS = [
        { id: 'youtube', title: 'YouTube', detail: 'Standard YouTube embed; recommended for compatibility.' },
        { id: 'youtube-nocookie', title: 'YouTube privacy-enhanced', detail: 'YouTube embed using the youtube-nocookie domain.' },
        { id: 'piped', title: 'Piped', detail: 'Alternative frontend. Availability depends on its public service.' },
        { id: 'invidious', title: 'Invidious', detail: 'Alternative frontend. Availability depends on its public service.' }
      ];
      var PLAYER_PREF = load('videoPlayer', 'youtube');
      if (!PLAYER_OPTIONS.some(function (option) { return option.id === PLAYER_PREF; })) {
        PLAYER_PREF = 'youtube';
      }
      function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
          return {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            '\'': '&#39;'
          }[c];
        });
      }
      function fmtDur(iso) {
        var m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(iso || '');
        if (!m) {
          return '';
        }
        var h = (+m[1] || 0) * 24 + (+m[2] || 0), mi = +m[3] || 0, s = +m[4] || 0;
        if (!h && !mi && !s) {
          return '';
        }
        var p = function (n) {
          return n < 10 ? '0' + n : '' + n;
        };
        return h ? h + ':' + p(mi) + ':' + p(s) : mi + ':' + p(s);
      }
      function fmtViews(n) {
        if (n == null) {
          return '';
        }
        var f = function (x, u) {
          return (x >= 10 ? Math.round(x) : Math.round(x * 10) / 10) + u;
        };
        if (n >= 1000000000) {
          return f(n / 1000000000, 'B') + ' views';
        }
        if (n >= 1000000) {
          return f(n / 1000000, 'M') + ' views';
        }
        if (n >= 1000) {
          return f(n / 1000, 'K') + ' views';
        }
        return n + ' views';
      }
      function ago(iso) {
        var t = Date.parse(iso);
        if (!t) {
          return '';
        }
        var s = Math.max(0, (Date.now() - t) / 1000);
        var u = [
          [
            31536000,
            'year'
          ],
          [
            2592000,
            'month'
          ],
          [
            604800,
            'week'
          ],
          [
            86400,
            'day'
          ],
          [
            3600,
            'hour'
          ],
          [
            60,
            'minute'
          ]
        ];
        for (var i = 0; i < u.length; i++) {
          if (s >= u[i][0]) {
            var n = Math.floor(s / u[i][0]);
            return n + ' ' + u[i][1] + (n > 1 ? 's' : '') + ' ago';
          }
        }
        return 'just now';
      }
      function norm(it) {
        var sn = it.snippet || {}, th = sn.thumbnails || {}, t = th.medium || th.high || th.default || {};
        var cd = it.contentDetails || {}, st = it.statistics || {}, ss = it.status || {};
        return {
          id: it.id,
          t: sn.title || 'Untitled',
          c: sn.channelTitle || '',
          img: t.url || 'https://i.ytimg.com/vi/' + it.id + '/mqdefault.jpg',
          d: fmtDur(cd.duration),
          live: sn.liveBroadcastContent === 'live',
          v: st.viewCount != null ? +st.viewCount : null,
          p: sn.publishedAt || '',
          emb: ss.embeddable !== false,
          desc: (sn.description || '').slice(0, 700)
        };
      }
      function reg(v) {
        vids[v.id] = v;
        return v;
      }
      function isLater(id) {
        return S.later.some(function (v) {
          return v.id === id;
        });
      }
      function watchUrl(id) {
        return 'https://www.youtube.com/watch?v=' + encodeURIComponent(id);
      }
      var cache = {};
      function apiErr(status, e) {
        var reason = e && e.errors && e.errors[0] && e.errors[0].reason || '';
        var msg = e && e.message || '';
        var out;
        if (/quota|dailyLimit|rateLimit/i.test(reason)) {
          out = 'The YouTube API quota for today is used up (it resets at midnight Pacific Time). Searches cost the most, so try Explore, or use your Library, which still works.';
        } else if (/referer|referrer/i.test(reason + msg)) {
          out = 'This API key is restricted to specific websites. Remove the HTTP-referrer restriction in Google Cloud, or allow this site.';
        } else if (/keyInvalid|API key not valid/i.test(reason + msg)) {
          out = 'The API key was rejected as invalid. Check API_KEY in the bookmarklet.';
        } else if (/accessNotConfigured|has not been used|disabled/i.test(reason + msg)) {
          out = 'YouTube Data API v3 is not enabled for this key\u2019s Google Cloud project.';
        } else if (/videoChartNotFound/i.test(reason)) {
          out = 'YouTube has no chart for this category in your region. Try another one.';
        } else {
          out = 'YouTube said: ' + (msg || 'HTTP ' + status);
        }
        return {
          kind: 'api',
          msg: out
        };
      }
      function errText(e) {
        if (e && e.kind === 'net') {
          return 'Couldn\u2019t reach YouTube. Check your connection \u2014 or this site\u2019s security policy may block the bookmarklet. Try running it on a different page.';
        }
        return e && e.msg || 'Something went wrong.';
      }
      function api(path, params) {
        var q = ['key=' + encodeURIComponent(API_KEY)];
        Object.keys(params).forEach(function (k) {
          if (params[k] !== '' && params[k] != null) {
            q.push(k + '=' + encodeURIComponent(params[k]));
          }
        });
        var url = API + path + '?' + q.join('&');
        var hit = cache[url];
        if (hit && Date.now() - hit.t < 600000) {
          return Promise.resolve(hit.j);
        }
        return fetch(url).then(function (r) {
          return r.json().catch(function () {
            return {};
          }).then(function (j) {
            if (!r.ok || j.error) {
              throw apiErr(r.status, j.error);
            }
            cache[url] = {
              t: Date.now(),
              j: j
            };
            return j;
          });
        }, function () {
          throw { kind: 'net' };
        });
      }
      function details(ids) {
        return api('videos', {
          part: PARTS,
          id: ids.join(','),
          maxResults: 50
        }).then(function (j) {
          var m = {};
          (j.items || []).forEach(function (it) {
            m[it.id] = norm(it);
          });
          return ids.map(function (i) {
            return m[i];
          }).filter(Boolean);
        });
      }
      function fetchPage(kind, token) {
        if (kind === 'explore') {
          var p = {
            part: PARTS,
            chart: 'mostPopular',
            regionCode: REGION,
            maxResults: 24,
            pageToken: token
          };
          if (S.cat !== '0') {
            p.videoCategoryId = S.cat;
          }
          return api('videos', p).then(function (j) {
            return {
              items: (j.items || []).map(norm),
              next: j.nextPageToken || ''
            };
          });
        }
        return api('search', {
          part: 'snippet',
          type: 'video',
          q: S.q,
          maxResults: 20,
          videoEmbeddable: 'true',
          safeSearch: 'moderate',
          pageToken: token
        }).then(function (j) {
          var ids = (j.items || []).map(function (i) {
            return i.id && i.id.videoId;
          }).filter(Boolean);
          var next = j.nextPageToken || '';
          if (!ids.length) {
            return {
              items: [],
              next: ''
            };
          }
          return details(ids).then(function (items) {
            return {
              items: items,
              next: next
            };
          });
        });
      }
      function loadList(kind, more) {
        var l = L[kind];
        if (more && l.loading) {
          return;
        }
        var id = ++l.id;
        l.loading = true;
        l.error = null;
        if (!more) {
          l.items = [];
          l.token = '';
          l.loaded = false;
        }
        paint();
        fetchPage(kind, more ? l.token : '').then(function (r) {
          if (id !== l.id) {
            return;
          }
          var seen = {};
          l.items.forEach(function (v) {
            seen[v.id] = 1;
          });
          r.items.forEach(function (v) {
            if (v.emb !== false && !seen[v.id]) {
              l.items.push(reg(v));
            }
          });
          l.token = r.next;
          l.loaded = true;
        }, function (e) {
          if (id !== l.id) {
            return;
          }
          l.error = errText(e);
        }).then(function () {
          if (id !== l.id) {
            return;
          }
          l.loading = false;
          paint();
        });
      }
      function ic(d) {
        return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
      }
      var ICON = {
        bm: ic('<path d="M6 3h12v18l-6-4-6 4z"/>'),
        x: ic('<path d="M6 6l12 12M18 6L6 18"/>'),
        settings: ic('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.6 2.8-.2-.1a1.7 1.7 0 0 0-1.8.2l-.2.1h-3.2l-.1-.2a1.7 1.7 0 0 0-1.5-1.1 1.7 1.7 0 0 0-1.4 1.1l-.1.2H6.5l-.1-.2a1.7 1.7 0 0 0-1.8-.2l-.2.1-1.6-2.8.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1v-3.2a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1 1.6-2.8.2.1a1.7 1.7 0 0 0 1.8-.2l.2-.1h3.2l.1.2a1.7 1.7 0 0 0 1.5 1.1 1.7 1.7 0 0 0 1.4-1.1l.1-.2h3.2l.1.2a1.7 1.7 0 0 0 1.8.2l.2-.1 1.6 2.8-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.5 1v3.2a1.7 1.7 0 0 0-1.5 1z"/>'),
        search: ic('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
        explore: ic('<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>'),
        lib: ic('<path d="M4 6h16M4 12h16M4 18h10"/>'),
        back: ic('<path d="M15 5l-7 7 7 7"/>'),
        ext: ic('<path d="M14 4h6v6M20 4l-9 9M18 14v5H5V6h5"/>'),
        share: ic('<path d="M12 15V3M7 8l5-5 5 5M5 13v7h14v-7"/>')
      };
      var LOGO = '<svg class="lg" viewBox="0 0 32 32" aria-hidden="true"><rect x="3" y="3" width="26" height="26" rx="7" fill="#171d24" stroke="#58d6c7" stroke-width="1.5"/><path d="M10 10l12 6-12 6z" fill="#58d6c7"/><circle cx="23.5" cy="8.5" r="2" fill="#ff8a62"/></svg>';
      var CSS = [
        '*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}',
        'button{font:inherit;color:inherit;cursor:pointer}',
        'svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;display:block}',
        '.app{position:fixed;top:0;left:0;right:0;bottom:0;z-index:2147483647;display:flex;flex-direction:column;overflow:hidden;',
        'background:radial-gradient(circle at 92% -8%,rgba(255,122,77,.16),transparent 42%),radial-gradient(circle at -10% 105%,rgba(123,224,195,.09),transparent 40%),#0a0c12;',
        'color:#ece8dc;font:15px/1.4 sans-serif}',
        '.top{padding:calc(env(safe-area-inset-top,0px) + 10px) 14px 8px}',
        '.row{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}',
        '.logo{display:flex;align-items:center}',
        '.lg{width:30px;height:30px;margin-right:8px}',
        '.w{font:italic 600 24px/1 serif;letter-spacing:-.3px}',
        '.v{display:none}',
        '.x{width:44px;height:44px;border-radius:50%;border:1px solid #262c3f;background:#12151f;display:flex;align-items:center;justify-content:center;padding:0}',
        '.head-actions{display:flex;gap:8px}',
        '.sf{position:relative}',
        '.sf svg{position:absolute;left:14px;top:12px;color:#8f8b80;width:18px;height:18px}',
        '.sf input{width:100%;font-size:16px;color:#ece8dc;background:#12151f;border:1px solid #262c3f;border-radius:999px;padding:11px 16px 11px 42px;outline:0;-webkit-appearance:none}',
        '.sf input:focus{border-color:#ff7a4d}',
        '.main{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:4px 0 24px}',
        '.chips{white-space:nowrap;overflow-x:auto;-webkit-overflow-scrolling:touch;padding:8px 14px 12px}',
        '.chip{display:inline-block;margin-right:8px;padding:7px 14px;border-radius:999px;border:1px solid #2a3047;background:transparent;color:#b9b4a6;font-size:13px}',
        '.chip.on{background:#ece8dc;color:#0a0c12;border-color:#ece8dc;font-weight:600}',
        '.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:20px 16px;padding:4px 14px}',
        '.card{position:relative;cursor:pointer}',
        '.th{position:relative;padding-top:56.25%;border-radius:14px;overflow:hidden;background:#151926}',
        '.th img{position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover}',
        '.dur,.nb{position:absolute;bottom:8px;padding:2px 7px;border-radius:6px;background:rgba(10,12,18,.82);font:600 11.5px/1.5 monospace}',
        '.dur{right:8px}.nb{left:8px;color:#ffb199}.dur.live{background:#ff7a4d;color:#0a0c12}',
        '.lb,.rm{position:absolute;top:8px;width:36px;height:36px;border-radius:50%;border:0;padding:0;display:flex;align-items:center;justify-content:center;background:rgba(10,12,18,.72);color:#ece8dc;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}',
        '.lb{right:8px}.rm{left:8px}.lb.on{color:#ff7a4d}.lb.on svg{fill:currentColor}',
        '.card h3{margin:9px 2px 2px;font-size:14.5px;line-height:1.3;font-weight:600;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
        '.card p{margin:0 2px;font-size:12.5px;color:#8f8b80}',
        '.spin{width:34px;height:34px;margin:30px auto;border-radius:50%;border:2px solid #262c3f;border-top-color:#ff7a4d;animation:sp .9s linear infinite}',
        '@keyframes sp{to{transform:rotate(360deg)}}',
        '.err{margin:14px;padding:16px;border-radius:14px;border:1px solid #5a2a22;background:#1a0f0e;color:#ffd0c2}',
        '.empty,.hint{padding:46px 28px;text-align:center;color:#8f8b80}',
        '.more{text-align:center;padding:20px}',
        '.note{padding:0 14px 4px;font-size:12px;color:#8f8b80}',
        '.btn{display:inline-flex;align-items:center;margin:0 8px 8px 0;padding:10px 16px;border-radius:999px;border:1px solid #2a3047;background:#151926;font-size:14px;text-decoration:none;color:#ece8dc}',
        '.btn svg{width:17px;height:17px;margin-right:7px}',
        '.btn.pri{background:#ff7a4d;border-color:#ff7a4d;color:#0a0c12;font-weight:600}',
        '.btn.on svg{fill:currentColor}.btn.on{color:#ff7a4d}',
        '.ttl{padding:6px 14px 2px;font:italic 600 20px/1.2 serif}',
        '.bar{display:flex;align-items:center;justify-content:space-between;padding-right:14px}',
        '.clr{background:none;border:0;color:#8f8b80;font-size:13px;text-decoration:underline}',
        '.nav{display:flex;border-top:1px solid #1c2133;background:rgba(10,12,18,.92);padding-bottom:env(safe-area-inset-bottom,0px)}',
        '.nav button{flex:1;border:0;background:none;padding:9px 0 7px;font-size:11px;color:#8f8b80;display:flex;flex-direction:column;align-items:center}',
        '.nav button svg{margin-bottom:3px}.nav button.on{color:#ff7a4d}',
        '.sheet{position:absolute;top:0;left:0;right:0;bottom:0;z-index:5;background:#0a0c12;display:flex;flex-direction:column}',
        '.sbar{padding:calc(env(safe-area-inset-top,0px) + 8px) 10px 8px}',
        '.sbody{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding-bottom:calc(env(safe-area-inset-bottom,0px) + 24px)}',
        '.wrap{max-width:960px;margin:0 auto}',
        '.stage{position:relative;padding-top:56.25%;background:#000}',
        '.stage iframe{position:absolute;top:0;left:0;width:100%;height:100%;border:0}',
        '.blk{position:absolute;top:0;left:0;right:0;bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:16px;background:#12151f;color:#ffd0c2;font-size:13.5px}',
        '.blk a{margin-top:10px}',
        '.info{padding:14px}',
        '.info h2{margin:0 0 4px;font-size:18px;line-height:1.3}',
        '.by{color:#8f8b80;font-size:13px;margin-bottom:14px}',
        '.desc{margin-top:8px;padding:14px;border-radius:14px;background:#12151f;color:#b9b4a6;font-size:13.5px;white-space:pre-wrap;word-wrap:break-word}'
      ].join('');
      var FIREBASE_SERVERS = {
        server1: {
          name: 'orbit-draw',
          version: '10.12.2',
          config: {
            apiKey: 'AIzaSyBus3Got70cA5zut8cX_9IGE7sH_-CKwe0',
            authDomain: 'orbit-39990.firebaseapp.com',
            projectId: 'orbit-39990',
            storageBucket: 'orbit-39990.firebasestorage.app',
            messagingSenderId: '38884893974',
            appId: '1:38884893974:web:3ca1df91f2ab32496f5c37'
          }
        },
        server2: {
          name: 'orbit-draw-server2',
          version: '13.4.0',
          config: {
            apiKey: 'AIzaSyDycavN3E-HeJfQE4fW7em5qM2HEv_OcZg',
            authDomain: 'orbit-server2.firebaseapp.com',
            projectId: 'orbit-server2',
            storageBucket: 'orbit-server2.firebasestorage.app',
            messagingSenderId: '152620799725',
            appId: '1:152620799725:web:4fa39d5953bfd6734bdee4',
            measurementId: 'G-6JZSY7JMH0'
          }
        }
      };
      var COLORS = [
          '#ece8dc',
          '#ff7a4d',
          '#ffd166',
          '#6fd36f',
          '#7be0c3',
          '#5aa9ff',
          '#c792ea',
          '#ff6b6b'
        ], SIZES = [
          4,
          10,
          22
        ], ST_BG = '#12151f', CODE_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      function loadArc() {
        var d = load('arc', null);
        if (!d || !Array.isArray(d.rooms)) {
          d = { rooms: [] };
        }
        return d;
      }
      var A = { d: loadArc() };
      var G = null;
      var FB = {};
      var SERVER_PREF = load('firebaseServer', 'server1');
      if (!FIREBASE_SERVERS[SERVER_PREF]) {
        SERVER_PREF = 'server1';
      }
      var SERVER_DRAFT = SERVER_PREF;
      var SERVER_ACTIVE = SERVER_PREF;
      var SERVER_FALLBACK = false;
      var SERVER_CHECK = { busy: false, text: '' };
      var QUICK = null;
      var QHS = load('arcadeScores', {});
      if (!QHS || typeof QHS !== 'object') {
        QHS = {};
      }
      var QUICK_GAMES = [
        { id: 'astro', title: 'Asteroid Drift', detail: 'Dodge the falling rocks. How long can you last?' },
        { id: 'sequence', title: 'Pattern Recall', detail: 'Repeat the growing color sequence. One mistake ends the run.' },
        { id: 'words', title: 'Word Sprint', detail: 'Type as many shuffled words as you can in 30 seconds.' },
        { id: 'snake', title: 'Snake', detail: 'Eat the food, grow longer, and avoid the walls and your tail.' }
      ];
      var WORD_BANK = 'about above actor acute admit adopt adult after again agent agree ahead alarm album alert alien align alike alive allow alone along alter among angel anger angle angry apart apple apply arena argue arise armed armor array aside asset audio avoid award aware awful basic beach began begin being below bench birth black blame blind block blood board brain brand brave bread break brick brief bring broad brown build built cable candy carry catch cause chain chair charm chart chase cheap check chest chief child civil claim class clean clear climb clock close coach coast color count court cover craft crash cream crime cross crowd crown dance death depth dirty doubt dozen draft drama dream dress drink drive earth eight enemy enjoy enter equal error event every exact exist extra faith false fault feast fence field fifth fifty fight final first flame flash fleet floor flour focus force frame fresh front fruit funny giant given glass globe glory going grace grade grand grant grass green greet group guard guest guide habit happy heart heavy hello horse hotel house human humor ideal image index inner input ivory issue joint judge juice knife known label labor large later laugh layer learn lease least leave legal level light limit local logic loose lucky lunch magic major maker march match maybe mayor metal meter might minor model money month moral motor mouse mouth movie music never night noise north noted novel nurse occur ocean offer often order other ought owner paper panel panic peace phase phone photo piece pilot pitch place plain plane plant plate point power press price prime print prior prize proof proud prove queen quick quiet quite radio raise range rapid ratio reach react ready realm relax reply right river roast rough round route royal ruler rural sadly salad scale scene score sense serve seven shade shall shape share sharp sheet shelf shell shine shirt shock shoot shore short shown sight since skill sleep slice slide small smart smile smoke solid solve sorry sound south space spare speak speed spend split sport staff stage start state steam steel stick still stone store storm story strip sugar suite table taste teach teeth terms thank their theme there thick thing think third those three throw tiger tight timer title today topic total touch tough tower track trade train treat trend trial tribe trick tried truck truly trust truth twice under union unity until upper urban usage usual valid value video visit vital voice waste watch water wheel where while white whole woman world worry worth write wrong yield young youth zebra'.split(' ');
      ICON.pad = ic('<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>');
      var ACSS = '.ahero{margin:6px 14px 14px;padding:18px;border-radius:18px;border:1px solid #2a3047;background:linear-gradient(135deg,rgba(255,122,77,.2),rgba(123,224,195,.08)),#12151f}.ahero h2{margin:0 0 4px;font:italic 600 24px/1.2 serif}.ahero p{margin:0 0 12px;color:#b9b4a6;font-size:13.5px}.cin{display:block;width:100%;margin:0 0 10px;font-size:18px;letter-spacing:4px;text-transform:uppercase;color:#ece8dc;background:#0a0c12;border:1px solid #262c3f;border-radius:12px;padding:11px 14px;outline:0;-webkit-appearance:none}.cin:focus{border-color:#ff7a4d}.app{-webkit-text-size-adjust:100%;text-size-adjust:100%}.gbar{display:flex;align-items:center;justify-content:space-between;padding:calc(env(safe-area-inset-top,0px) + 8px) 10px 6px}.gsc{font:600 18px/1 monospace;color:#7be0c3;letter-spacing:2px}.dst{padding:0 12px 6px;font-size:12px;color:#8f8b80;text-align:center;min-height:18px}.gbox{position:relative;flex:1;min-height:0;display:flex;align-items:center;justify-content:center;touch-action:none;overflow:hidden;-webkit-user-select:none;user-select:none}.gc{display:block;border-radius:10px;touch-action:none;border:1px solid #262c3f}.dtools{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;padding:8px 10px calc(env(safe-area-inset-bottom,0px) + 10px)}.dc{width:34px;height:34px;border-radius:50%;border:2px solid #2a3047;padding:0}.dc.on{border-color:#ece8dc;box-shadow:0 0 0 2px #ff7a4d}.ds{width:42px;height:34px;border-radius:12px;border:1px solid #2a3047;background:#151926;display:flex;align-items:center;justify-content:center;padding:0}.ds i{display:block;border-radius:50%;background:#ece8dc}.ds.on,.de.on{border-color:#ff7a4d}.de{height:34px;padding:0 12px;border-radius:12px;border:1px solid #2a3047;background:#151926;font-size:13px}' + '.gov{position:absolute;top:0;left:0;right:0;bottom:0;display:flex;align-items:center;justify-content:center;pointer-events:none}.gov.m{pointer-events:auto;background:rgba(10,12,18,.94);overflow-y:auto}.gm{text-align:center;padding:16px;width:100%}.gm h2{margin:0 0 6px;font:italic 600 24px/1.2 serif}.gm p{margin:0 0 8px;color:#b9b4a6;font-size:14px}.gm .big{font:600 30px/1.1 monospace;color:#7be0c3;letter-spacing:3px;margin:8px 0 12px}.gl{padding:0 12px 4px;font-size:12px;color:#b9b4a6;max-height:64px;overflow:hidden}.gl b{color:#7be0c3;font-weight:600}.gf{display:flex;gap:8px;padding:6px 10px calc(env(safe-area-inset-bottom,0px) + 10px)}.gf input{flex:1;min-width:0;font-size:16px;color:#ece8dc;background:#12151f;border:1px solid #262c3f;border-radius:999px;padding:10px 16px;outline:0;-webkit-appearance:none}.gf input:focus{border-color:#ff7a4d}.gf input:disabled{opacity:.5}';
      ACSS += '.online-card{margin:10px 14px;padding:16px;border:1px solid #2a3047;border-radius:16px;background:#12151f}.online-card h3{margin:0 0 4px}.online-card p{margin:0 0 10px;color:#b9b4a6;font-size:13px}.online-code{display:flex;gap:8px;margin-top:8px}.online-code input{flex:1;min-width:0;font-size:15px;letter-spacing:3px;text-transform:uppercase;color:#ece8dc;background:#0a0c12;border:1px solid #2a3047;border-radius:12px;padding:10px;outline:0}.online-bar{display:flex;align-items:center;justify-content:space-between;padding:8px 12px}.online-code-label{font:600 16px monospace;color:#7be0c3;letter-spacing:2px}.online-status{padding:6px 14px;text-align:center;color:#b9b4a6;font-size:13px;min-height:28px}.online-players{display:flex;justify-content:center;gap:16px;flex-wrap:wrap;color:#b9b4a6;font-size:13px}.online-you{color:#7be0c3;font-weight:600}.word-grid{display:grid;grid-template-columns:repeat(5,48px);justify-content:center;gap:5px;margin:14px auto}.word-cell{display:grid;place-items:center;width:48px;height:48px;border:1px solid #4a5060;border-radius:6px;font:600 22px monospace;text-transform:uppercase}.word-cell.yes{background:#39a96b;border-color:#39a96b}.word-cell.close{background:#d6a637;border-color:#d6a637}.word-cell.no{background:#555b68;border-color:#555b68}.word-form{display:flex;justify-content:center;gap:8px;margin:10px}.word-form input{width:180px;font-size:18px;letter-spacing:4px;text-transform:uppercase;text-align:center;color:#ece8dc;background:#0a0c12;border:1px solid #2a3047;border-radius:12px;padding:10px;outline:0}.word-legend{text-align:center;color:#b9b4a6;font-size:12px}.golf-canvas{display:block;width:min(92vw,360px);height:auto;margin:8px auto;border:1px solid #2a3047;border-radius:14px;touch-action:none;background:#163b2b}.signal-wrap{text-align:center;padding:14px}.signal-lamp{width:min(72vw,260px);height:min(72vw,260px);max-height:260px;margin:18px auto;border:0;border-radius:50%;background:#293041;color:#ece8dc;font:600 24px sans-serif;transition:background .1s,transform .1s}.signal-lamp.ready{background:#39c98a;color:#08110d}.signal-lamp:disabled{cursor:default}.online-error{color:#ffb199}';
      ACSS += '.server-card{margin:10px 14px;padding:14px;border:1px solid #2a3047;border-radius:14px;background:#12151f}.server-card strong{display:block;font-size:14px}.server-card p{margin:8px 0 0;color:#8f8b80;font-size:12px}.server-options{display:flex;gap:8px;margin-top:10px}.server-option{flex:1;min-height:48px;margin:0;padding:8px;border:1px solid #2a3047;border-radius:10px;background:#0a0c12;color:#ece8dc;font-size:13px}.server-option.on{border-color:#ff7a4d;background:#242031;color:#fff}.server-test{min-height:44px;margin:12px 0 0}.server-feedback{min-height:18px}.server-meta{text-align:center;color:#8f8b80;font-size:11px;padding:2px}.settings-section{margin:10px 14px 18px;padding:16px;border:1px solid #2a3047;border-radius:16px;background:#12151f}.settings-section h3{margin:0 0 4px;font-size:16px}.settings-section>p{margin:0 0 12px;color:#b9b4a6;font-size:13px}.setting-options{display:grid;gap:8px}.setting-option{display:block;width:100%;min-height:54px;margin:0;padding:10px 12px;text-align:left;border:1px solid #2a3047;border-radius:12px;background:#0a0c12;color:#ece8dc}.setting-option.on{border-color:#ff7a4d;background:#242031}.setting-title,.setting-detail{display:block}.setting-title{font-weight:600}.setting-detail{margin-top:3px;color:#b9b4a6;font-size:12px}.settings-section .settings-note{margin:12px 0 0;color:#8f8b80;font-size:12px}.settings-section .server-card{margin:8px 0 0;padding:0;border:0;background:transparent}.player-picker{margin:0 0 14px;padding:12px;border:1px solid #2a3047;border-radius:12px;background:#12151f}.player-picker summary{min-height:42px;padding:10px 4px;font-weight:600;cursor:pointer}.player-picker .setting-options{padding-top:8px}.arcade-section{max-width:1120px;margin:0 auto 20px}.online-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:10px;padding:0 14px}.online-card{margin:0;min-width:0}.arcade-section>.note{padding:0 14px 8px}.arcade-section .f4-join input,.arcade-section .cin{min-height:46px}.arcade-section .btn{min-height:44px}.qgames{grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr))}.qgame{min-height:152px}.qgame .btn{min-height:46px}.q-snake{display:block;width:min(90vw,360px);height:auto;margin:12px auto;border:1px solid #2a3047;border-radius:10px;background:#0a0c12}.q-dpad{display:grid;grid-template-columns:repeat(3,56px);justify-content:center;gap:5px}.q-dpad button{height:48px;margin:0;padding:0}.osnake-canvas{display:block;width:min(92vw,432px);height:auto;margin:10px auto;border:1px solid #2a3047;border-radius:14px;background:#0a0c12;touch-action:none}.osnake-dpad{display:grid;grid-template-columns:repeat(3,58px);justify-content:center;gap:5px}.osnake-dpad button{height:46px;margin:0;padding:0}@media(min-width:700px){.arcade-section{padding:0 10px}.online-grid{gap:14px}.qgames{gap:14px}.online-card,.qgame{padding:20px}}';
      ACSS += '.qgames{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;padding:0 14px 14px}.qgame,.qplay{padding:16px;border:1px solid #2a3047;border-radius:16px;background:#12151f}.qgame h3{margin:0 0 5px;font-size:16px}.qgame p,.qplay p{margin:0 0 12px;color:#b9b4a6;font-size:13px}.qgame .btn{margin-bottom:0}.qhead{display:flex;align-items:center;justify-content:space-between;padding:8px 14px}.qhead h2{margin:0;font:italic 600 21px/1.2 serif}.qplay{margin:6px 14px 16px}.qstats{display:flex;justify-content:space-around;margin:12px 0;padding:12px;border-radius:12px;background:#0a0c12;color:#b9b4a6;font-size:13px}.qstats b{color:#7be0c3;font:600 16px monospace}.q-canvas{display:block;width:100%;max-width:360px;height:auto;margin:12px auto;border:1px solid #2a3047;border-radius:14px;background:#0a0c12}.q-controls{display:flex;justify-content:center;gap:14px}.q-controls .btn{min-width:76px;font-size:20px}.q-sequence{display:grid;grid-template-columns:repeat(2,minmax(90px,130px));justify-content:center;gap:10px;margin:18px 0}.q-pad{height:92px;border:2px solid rgba(255,255,255,.15);border-radius:18px;opacity:.78;transition:opacity .12s,transform .12s}.q-pad:active,.q-pad.flash{opacity:1;transform:scale(.96);box-shadow:0 0 18px currentColor}.q-pad-0{background:#ff5964;color:#ff5964}.q-pad-1{background:#39c98a;color:#39c98a}.q-pad-2{background:#4388ff;color:#4388ff}.q-pad-3{background:#ffc247;color:#ffc247}.q-word{display:flex;gap:8px;margin:12px 0}.q-word input{flex:1;min-width:0;font-size:16px;color:#ece8dc;background:#0a0c12;border:1px solid #2a3047;border-radius:999px;padding:10px 15px;outline:0}.q-word input:focus{border-color:#ff7a4d}.q-prompt{margin:16px 0!important;text-align:center;font:600 26px monospace;color:#7be0c3}.q-status{min-height:20px;text-align:center;color:#b9b4a6;font-size:13px}.q-status.bad{color:#ffb199}.f4-intro{margin:10px 14px;padding:14px;border:1px solid #2a3047;border-radius:16px;background:#12151f}.f4-intro h3{margin:0 0 5px}.f4-intro p{margin:0 0 10px;color:#b9b4a6;font-size:13px}.f4-join{display:flex;gap:8px}.f4-join input{flex:1;min-width:0;font-size:16px;letter-spacing:3px;text-transform:uppercase;color:#ece8dc;background:#0a0c12;border:1px solid #2a3047;border-radius:12px;padding:10px;outline:0}.f4-bar{display:flex;align-items:center;justify-content:space-between;padding:8px 12px}.f4-code{font:600 16px monospace;color:#7be0c3;letter-spacing:2px}.f4-status{padding:4px 14px 12px;text-align:center;color:#b9b4a6;font-size:13px;min-height:24px}.f4-board{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px;width:min(94vw,420px);margin:8px auto;padding:8px;border-radius:16px;background:#1d315d;box-shadow:0 8px 24px rgba(0,0,0,.25)}.f4-cell{aspect-ratio:1;border:0;border-radius:50%;padding:0;background:#0a0c12;color:transparent;box-shadow:inset 0 2px 6px rgba(0,0,0,.4)}.f4-cell.red{background:#ff7a4d;box-shadow:inset 0 2px 6px rgba(0,0,0,.3)}.f4-cell.yellow{background:#ffd166;box-shadow:inset 0 2px 6px rgba(0,0,0,.3)}.f4-cell:disabled{cursor:default}.f4-players{display:flex;justify-content:center;gap:18px;flex-wrap:wrap;color:#b9b4a6;font-size:13px}.f4-players .f4-red{color:#ff7a4d}.f4-players .f4-yellow{color:#ffd166}.f4-you{font-weight:600}.f4-win{margin:10px 0;text-align:center;font:600 18px monospace;color:#7be0c3}';
      ACSS += '.arcade-actions{display:flex;flex-wrap:wrap;gap:4px}.arcade-actions .btn{min-height:48px}.player-picker summary:focus-visible,.setting-option:focus-visible,.server-option:focus-visible{outline:2px solid #7be0c3;outline-offset:2px}';
      function newCode() {
        var s = '', a = new Uint8Array(6), i;
        crypto.getRandomValues(a);
        for (i = 0; i < 6; i++) {
          s += CODE_CH.charAt(a[i] % 32);
        }
        return s;
      }
      function fbErr(e) {
        var c = e && e.code || '', m = e && e.message || '';
        if (c === 'nf') {
          return 'No room with that code.';
        }
        if (/failed-precondition|not-found/.test(c)) {
          return 'Server database is not ready. Create the default Cloud Firestore database for this Firebase project.';
        }
        if (/unavailable|deadline-exceeded|network-request-failed/.test(c)) {
          return 'Could not reach this Firebase server. Check the connection and Firebase project status.';
        }
        if (/unauthenticated|user-token-expired/.test(c)) {
          return 'Firebase sign-in failed. Enable Anonymous sign-in in this project and try again.';
        }
        if (/operation-not-allowed|admin-restricted/.test(c)) {
          return 'Turn on Anonymous sign-in in Firebase Authentication.';
        }
        if (/permission-denied/.test(c)) {
          return 'Firestore rules block access to ' + FIREBASE_SERVERS[SERVER_ACTIVE].config.projectId + '. Publish rules in that project and allow this game mode.';
        }
        if (/api-key|referer|requests-from/i.test(c + m)) {
          return 'The Firebase API key is restricted to certain websites. Remove that restriction.';
        }
        if (!c) {
          return 'Couldn\u2019t load Firebase. This site\u2019s security policy may block it, so try another page.';
        }
        return 'Connection problem (' + c + ').';
      }
      function fbInit(server, allowFallback) {
        server = server || SERVER_PREF;
        if (!FIREBASE_SERVERS[server]) {
          server = 'server1';
        }
        if (FB[server]) {
          return FB[server];
        }
        var config = FIREBASE_SERVERS[server], base = 'https://www.gstatic.com/firebasejs/' + config.version + '/';
        var task = Promise.all([
          import(base + 'firebase-app.js'),
          import(base + 'firebase-auth.js'),
          import(base + 'firebase-firestore.js')
        ]).then(function (m) {
          var app, db, au;
          try {
            app = m[0].getApp(config.name);
          } catch (e) {
            app = m[0].initializeApp(config.config, config.name);
          }
          au = m[1].getAuth(app);
          try {
            db = m[2].initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
          } catch (e) {
            db = m[2].getFirestore(app);
          }
          return (au.authStateReady ? au.authStateReady() : Promise.resolve()).then(function () {
            return au.currentUser || m[1].signInAnonymously(au).then(function (c) {
              return c.user;
            });
          }).then(function (u) {
            return m[2].getDocFromServer(m[2].doc(db, 'rooms', 'HEALTH')).catch(function (e) {
              if (e && /permission-denied/.test(e.code || '')) {
                return null;
              }
              throw e;
            }).then(function () {
              SERVER_ACTIVE = server;
              SERVER_FALLBACK = server !== SERVER_PREF;
              return {
                fs: m[2],
                db: db,
                uid: u.uid,
                server: server
              };
            });
          });
        });
        FB[server] = task;
        task.catch(function () {
          if (FB[server] === task) {
            delete FB[server];
          }
        });
        if (allowFallback === false) {
          return task;
        }
        return task.catch(function () {
          var backup = server === 'server1' ? 'server2' : 'server1';
          SERVER_ACTIVE = backup;
          SERVER_FALLBACK = true;
          return fbInit(backup, false);
        });
      }
      function serverCardHtml() {
        var options = [
          ['server1', 'Server 1 \u00b7 orbit-39990'],
          ['server2', 'Server 2 \u00b7 orbit-server2']
        ];
        return '<section class="server-card"><strong>Multiplayer server</strong><div class="server-options" role="group" aria-label="Choose multiplayer server">' + options.map(function (item) {
          return '<button type="button" class="server-option' + (SERVER_DRAFT === item[0] ? ' on' : '') + '" data-act="server" data-v="' + item[0] + '" aria-pressed="' + (SERVER_DRAFT === item[0] ? 'true' : 'false') + '">' + item[1] + '</button>';
        }).join('') + '</div><p>' + (SERVER_FALLBACK ? 'The selected server was unavailable; using Server ' + (SERVER_ACTIVE === 'server2' ? '2' : '1') + ' as backup.' : 'Saved: Server ' + (SERVER_PREF === 'server2' ? '2' : '1') + '. Room codes are separate for each server.') + '</p><div class="server-actions"><button class="btn pri server-save" data-act="server-save">Save server choice</button><button class="btn server-test" data-act="server-test"' + (SERVER_CHECK.busy ? ' disabled' : '') + '>Test selected server</button></div><p class="server-feedback" role="status">' + esc(SERVER_CHECK.text) + '</p></section>';
      }
      function chooseServer(server) {
        if (!FIREBASE_SERVERS[server]) {
          return;
        }
        SERVER_DRAFT = server;
        SERVER_CHECK = { busy: false, text: 'Server ' + (server === 'server2' ? '2' : '1') + ' selected. Save to use it for games.' };
        paint();
      }
      function saveServerChoice() {
        if (!FIREBASE_SERVERS[SERVER_DRAFT]) {
          return;
        }
        SERVER_PREF = SERVER_DRAFT;
        SERVER_ACTIVE = SERVER_DRAFT;
        SERVER_FALLBACK = false;
        SERVER_CHECK = { busy: false, text: 'Saved Server ' + (SERVER_PREF === 'server2' ? '2' : '1') + ' for future games.' };
        FB = {};
        save('firebaseServer', SERVER_PREF);
        paint();
      }
      function serverMessage(server) {
        var active = server || SERVER_ACTIVE, label = 'Server ' + (active === 'server2' ? '2' : '1');
        return SERVER_FALLBACK ? 'Selected Server ' + (SERVER_PREF === 'server2' ? '2' : '1') + ' unavailable; connected to ' + label + ' backup.' : 'Connected to ' + label + '.';
      }
      function checkServer() {
        if (SERVER_CHECK.busy) {
          return;
        }
        var server = SERVER_DRAFT, config = FIREBASE_SERVERS[server];
        SERVER_CHECK = { busy: true, text: 'Connecting to Server ' + (server === 'server2' ? '2' : '1') + '\u2026' };
        paint();
        fbInit(server, false).then(function (F) {
          return F.fs.getDocFromServer(F.fs.doc(F.db, 'rooms', 'HEALTH')).then(function () {
            return false;
          }).catch(function (e) {
            if (e && /permission-denied/.test(e.code || '')) {
              return true;
            }
            throw e;
          });
        }).then(function (rulesDeniedRead) {
          if (SERVER_DRAFT !== server) {
            return;
          }
          SERVER_CHECK = {
            busy: false,
            text: 'Connected to ' + config.config.projectId + '. Firebase Auth and Firestore responded.' + (rulesDeniedRead ? ' Rules denied the test read; room rules must still permit game operations.' : '')
          };
          paint();
        }).catch(function (e) {
          if (SERVER_DRAFT !== server) {
            return;
          }
          SERVER_CHECK = { busy: false, text: 'Server test failed: ' + fbErr(e) };
          paint();
        });
      }
      function choosePlayer(id) {
        if (!PLAYER_OPTIONS.some(function (option) { return option.id === id; })) {
          return;
        }
        PLAYER_PREF = id;
        save('videoPlayer', id);
        if (S.playing) {
          var stage = sheet.querySelector('.stage'), selected = PLAYER_OPTIONS.filter(function (option) { return option.id === id; })[0];
          if (stage) {
            stage.innerHTML = '';
            mountPlayer(stage, S.playing);
          }
          var buttons = sheet.querySelectorAll('[data-act="player"]');
          for (var i = 0; i < buttons.length; i++) {
            var active = buttons[i].getAttribute('data-v') === id;
            buttons[i].classList.toggle('on', active);
            buttons[i].setAttribute('aria-pressed', active ? 'true' : 'false');
          }
          var summary = sheet.querySelector('.player-picker summary');
          if (summary && selected) {
            summary.textContent = 'Player showing an error? Change player \u00b7 ' + selected.title;
          }
        } else {
          paint();
        }
      }
      function playerOptionButtons() {
        return PLAYER_OPTIONS.map(function (option) {
          return '<button type="button" class="setting-option' + (PLAYER_PREF === option.id ? ' on' : '') + '" data-act="player" data-v="' + option.id + '" aria-pressed="' + (PLAYER_PREF === option.id ? 'true' : 'false') + '"><span class="setting-title">' + option.title + '</span><span class="setting-detail">' + option.detail + '</span></button>';
        }).join('');
      }
      function settingsHtml() {
        return '<div class="qhead"><span></span><h2>Settings</h2><span></span></div><div class="settings-section"><h3>Video player</h3><p>Choose which embedded player opens videos. Your choice is saved on this device.</p><div class="setting-options">' + playerOptionButtons() + '</div><p class="settings-note">Alternative player services may be unavailable or may not play every video. Videos blocked outside YouTube open in YouTube instead.</p></div><div class="settings-section"><h3>Multiplayer server</h3>' + serverCardHtml() + '</div>';
      }
      function arcadeHtml() {
        if (QUICK) {
          return quickHtml();
        }
        var r = A.d.rooms, serverLabel = SERVER_FALLBACK ? 'Server ' + (SERVER_ACTIVE === 'server2' ? '2' : '1') + ' backup (selected Server ' + (SERVER_PREF === 'server2' ? '2' : '1') + ' unavailable)' : 'Server ' + (SERVER_PREF === 'server2' ? '2' : '1') + ' selected';
        var solo = QUICK_GAMES.map(function (g) {
          return '<section class="qgame"><h3>' + g.title + '</h3><p>' + g.detail + '</p><p>Best: ' + (+QHS[g.id] || 0) + '</p><button class="btn pri" data-act="q" data-v="play:' + g.id + '">Play</button></section>';
        }).join('');
        var online = onlineGameCard('snake', 'Snake Arena', 'Play live with a friend. Grow longer and eat smaller snakes.') + onlineGameCard('minigolf', 'Mini Golf', 'Take turns aiming and putting through a short course.') + onlineGameCard('word', 'Word Duel', 'Share six guesses and work together to uncover the hidden word.') + onlineGameCard('signal', 'Mystery Match', 'A quick online challenge. Start a room and find out.') + '<section class="online-card"><h3>Connect Four</h3><p>Take turns dropping pieces. Share a room code to invite a friend.</p><button class="btn pri" data-act="ar" data-v="new4">Create match</button><div class="f4-join"><input class="f4-code-input" maxlength="6" placeholder="ROOM CODE" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="btn" data-act="ar" data-v="join4">Join</button></div></section><section class="online-card"><h3>Drawpoint</h3><p>Draw together on a shared canvas, or start a word-guessing game.</p><div class="arcade-actions"><button class="btn pri" data-act="ar" data-v="pub">Public canvas</button><button class="btn" data-act="ar" data-v="new">Private room</button><button class="btn" data-act="ar" data-v="newg">Guess game</button></div></section>';
        var recent = r.length ? '<div class="ttl">Recent rooms</div><div class="chips">' + r.map(function (c) {
          return '<button class="chip" data-act="ar" data-v="rj:' + esc(c) + '">' + esc(c) + '</button>';
        }).join('') + '</div>' : '';
        return '<section class="arcade-section"><div class="ttl">Solo games</div><div class="note">Play offline on this device. Solo games do not use Firebase.</div><div class="qgames">' + solo + '</div></section><section class="arcade-section"><div class="ttl">Online games</div><div class="note">' + esc(serverLabel) + ' \u00b7 change the server or run a connection test in Settings.</div><div class="online-grid">' + online + '</div></section><section class="arcade-section"><div class="ttl">Join by room code</div><div class="online-grid"><section class="online-card"><h3>Join a game</h3><p>Enter the six-character code your friend shared.</p><input class="cin" maxlength="6" placeholder="ABC123" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="btn pri" data-act="ar" data-v="join">Join room</button></section></div>' + recent + '</section>';
      }
      function onlineGameCard(kind, title, detail) {
        return '<section class="online-card"><h3>' + title + '</h3><p>' + detail + '</p><button class="btn pri" data-act="on" data-v="new:' + kind + '">Create room</button><div class="online-code"><input class="online-input-' + kind + '" maxlength="6" placeholder="ROOM CODE" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="btn" data-act="on" data-v="join:' + kind + '">Join</button></div></section>';
      }
      function arcadeAct(v) {
        var p = v.split(':'), a = p[0], x = p[1];
        if (a === 'back') {
          gameStop();
          sheet.innerHTML = '';
          sheet.style.display = 'none';
          paint();
        } else if (a === 'pub') {
          enterRoom('PUBLIC', 'public');
        } else if (a === 'new') {
          enterRoom(newCode(), 'create');
        } else if (a === 'newg') {
          enterRoom(newCode(), 'guess');
        } else if (a === 'new4') {
          enterFourRoom(newCode(), 'create');
        } else if (a === 'join4') {
          var fourInput = root.querySelector('.f4-code-input'), fourCode = (fourInput && fourInput.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
          if (fourCode.length !== 6) {
            window.alert('Enter the 6-character room code.');
            return;
          }
          enterFourRoom(fourCode, 'join');
        } else if (a === 'drop4') {
          fourDrop(+x);
        } else if (a === 'again4') {
          fourAgain();
        } else if (a === 'share4') {
          shareFourCode();
        } else if (a === 'gstart' && G) {
          G.start();
        } else if (a === 'gagain' && G) {
          G.again();
        } else if (a === 'gpick' && G) {
          G.pickWord(+x);
        } else if (a === 'rj') {
          enterRoom(x, 'join');
        } else if (a === 'join') {
          var el = root.querySelector('.cin'), c = (el && el.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
          if (c.length !== 6) {
            window.alert('Enter the 6-character room code.');
            return;
          }
          enterRoom(c, 'join');
        } else if (a === 'share') {
          shareCode();
        } else if (a === 'clear') {
          clearRoom();
        }
      }
      function fourStatus(me, text, bad) {
        var el = sheet.querySelector('.f4-status');
        if (el && G === me) {
          el.textContent = text;
          el.style.color = bad ? '#ffb199' : '#b9b4a6';
        }
      }
      function fourError(e) {
        if (e && e.code === 'nf') {
          return 'No Connect Four room with that code.';
        }
        if (e && e.code === 'full') {
          return 'That room already has two players.';
        }
        if (e && e.code === 'taken') {
          return 'That room code is already in use. Try creating another.';
        }
        if (e && e.code === 'wrong') {
          return 'That code belongs to a different game.';
        }
        return fbErr(e);
      }
      function fourName() {
        return ((profiles.filter(function (x) {
          return x.id === profile;
        })[0] || { n: 'Me' }).n || 'Me').slice(0, 20);
      }
      function enterFourRoom(code, mode) {
        gameStop();
        sheet.innerHTML = '<div class="f4-bar"><button class="btn" data-act="ar" data-v="back" style="margin:0">' + ICON.back + 'Back</button><span class="f4-code">' + esc(code) + '</span><button class="btn" data-act="ar" data-v="share4" style="margin:0">' + ICON.share + 'Invite</button></div><div class="f4-status">Connecting to room\u2026</div>';
        sheet.style.display = 'flex';
        var me = G = { code: code, off: [], mode: 'connect4', rd: null, uid: '' };
        fbInit().then(function (F) {
          if (G !== me) {
            return;
          }
          var fs = F.fs, ref = fs.doc(F.db, 'rooms', code), name = fourName();
          me.fs = fs;
          me.db = F.db;
          me.rref = ref;
          me.uid = F.uid;
          me.server = F.server;
          var setup = mode === 'create' ? fs.runTransaction(F.db, function (tx) {
            return tx.get(ref).then(function (snap) {
              if (snap.exists()) {
                throw { code: 'taken' };
              }
              tx.set(ref, {
                code: code,
                mode: 'connect4',
                status: 'waiting',
                p1: F.uid,
                p2: '',
                n1: name,
                n2: '',
                board: Array(42).fill(''),
                turn: F.uid,
                winner: '',
                created: Date.now(),
                exp: new Date(Date.now() + 30 * 86400000)
              });
            });
          }) : fs.runTransaction(F.db, function (tx) {
            return tx.get(ref).then(function (snap) {
              if (!snap.exists()) {
                throw { code: 'nf' };
              }
              var d = snap.data();
              if (d.mode !== 'connect4') {
                throw { code: 'wrong' };
              }
              if (d.p1 === F.uid || d.p2 === F.uid) {
                return;
              }
              if (d.status !== 'waiting' || d.p2) {
                throw { code: 'full' };
              }
              tx.update(ref, {
                p2: F.uid,
                n2: name,
                status: 'playing',
                turn: d.p1,
                board: Array(42).fill('')
              });
            });
          });
          return setup.then(function () {
            if (G !== me) {
              return;
            }
            me.off.push(fs.onSnapshot(ref, function (snap) {
              if (G !== me) {
                return;
              }
              if (!snap.exists()) {
                fourStatus(me, 'This room no longer exists.', true);
                return;
              }
              var d = snap.data();
              if (d.mode !== 'connect4') {
                fourStatus(me, 'This code is not a Connect Four room.', true);
                return;
              }
              me.rd = d;
              fourRender(me);
            }, function (e) {
              fourStatus(me, fourError(e), true);
            }));
          });
        }).catch(function (e) {
          fourStatus(me, fourError(e), true);
        });
      }
      function fourRender(me) {
        if (G !== me || !me.rd) {
          return;
        }
        var d = me.rd, board = Array.isArray(d.board) && d.board.length === 42 ? d.board : Array(42).fill(''), local = me.uid === d.p1 || me.uid === d.p2, canMove = local && d.status === 'playing' && d.turn === me.uid, text = '', html, i, row, col, value, disabled;
        if (d.status === 'waiting') {
          text = me.uid === d.p1 ? 'Waiting for a friend to join. Share the room code above.' : 'Waiting for the host to start.';
        } else if (d.status === 'over') {
          text = d.winner ? (d.winner === me.uid ? 'You win!' : (d.winner === d.p1 ? esc(d.n1 || 'Red') : esc(d.n2 || 'Yellow')) + ' wins!') : 'It’s a draw!';
        } else if (!local) {
          text = 'This room is full.';
        } else {
          text = canMove ? 'Your turn — choose a column.' : 'Waiting for ' + esc(d.turn === d.p1 ? d.n1 || 'Red' : d.n2 || 'Yellow') + ' to move.';
        }
        html = '<div class="f4-bar"><button class="btn" data-act="ar" data-v="back" style="margin:0">' + ICON.back + 'Back</button><span class="f4-code">' + esc(me.code) + '</span><button class="btn" data-act="ar" data-v="share4" style="margin:0">' + ICON.share + 'Invite</button></div><div class="server-meta">' + esc(serverMessage(me.server)) + '</div><div class="f4-players"><span class="' + (me.uid === d.p1 ? 'f4-you' : '') + '"><b class="f4-red">Red</b> ' + esc(d.n1 || 'Player 1') + (me.uid === d.p1 ? ' (you)' : '') + '</span><span class="' + (me.uid === d.p2 ? 'f4-you' : '') + '"><b class="f4-yellow">Yellow</b> ' + esc(d.n2 || 'Waiting for player') + (d.p2 && me.uid === d.p2 ? ' (you)' : '') + '</span></div>';
        if (d.status !== 'waiting') {
          html += '<div class="f4-board" role="grid" aria-label="Connect Four board">';
          for (row = 0; row < 6; row++) {
            for (col = 0; col < 7; col++) {
              i = row * 7 + col;
              value = board[i];
              disabled = !canMove || !!value || !!board[col];
              html += '<button class="f4-cell' + (value === d.p1 ? ' red' : value === d.p2 ? ' yellow' : '') + '" data-act="ar" data-v="drop4:' + col + '" aria-label="Column ' + (col + 1) + (value ? ', occupied' : ', empty') + '"' + (disabled ? ' disabled' : '') + '></button>';
            }
          }
          html += '</div>';
        } else {
          html += '<div class="f4-win">Room code: ' + esc(me.code) + '</div>';
        }
        html += '<div class="f4-status' + (d.status === 'over' && d.winner === me.uid ? ' f4-win' : '') + '">' + text + '</div>';
        if (d.status === 'over' && local) {
          html += '<div style="text-align:center"><button class="btn pri" data-act="ar" data-v="again4">Play again</button></div>';
        }
        sheet.innerHTML = html;
      }
      function fourHasWon(board, row, col, player) {
        var dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
        for (var i = 0; i < dirs.length; i++) {
          var count = 1;
          for (var sign = -1; sign <= 1; sign += 2) {
            var r = row + dirs[i][0] * sign, c = col + dirs[i][1] * sign;
            while (r >= 0 && r < 6 && c >= 0 && c < 7 && board[r * 7 + c] === player) {
              count++;
              r += dirs[i][0] * sign;
              c += dirs[i][1] * sign;
            }
          }
          if (count >= 4) {
            return true;
          }
        }
        return false;
      }
      function fourDrop(col) {
        var me = G;
        if (!me || me.mode !== 'connect4' || !Number.isInteger(col) || col < 0 || col > 6) {
          return;
        }
        me.fs.runTransaction(me.db, function (tx) {
          return tx.get(me.rref).then(function (snap) {
            if (!snap.exists()) {
              return;
            }
            var d = snap.data();
            if (d.mode !== 'connect4' || d.status !== 'playing' || d.turn !== me.uid || (me.uid !== d.p1 && me.uid !== d.p2) || !Array.isArray(d.board) || d.board.length !== 42) {
              return;
            }
            var board = d.board.slice(), row = 5;
            while (row >= 0 && board[row * 7 + col]) {
              row--;
            }
            if (row < 0) {
              return;
            }
            board[row * 7 + col] = me.uid;
            var won = fourHasWon(board, row, col, me.uid), tied = !won && board.every(Boolean);
            tx.update(me.rref, {
              board: board,
              turn: won || tied ? '' : me.uid === d.p1 ? d.p2 : d.p1,
              status: won || tied ? 'over' : 'playing',
              winner: won ? me.uid : ''
            });
          });
        }).catch(function (e) {
          fourStatus(me, fourError(e), true);
        });
      }
      function fourAgain() {
        var me = G;
        if (!me || me.mode !== 'connect4') {
          return;
        }
        me.fs.runTransaction(me.db, function (tx) {
          return tx.get(me.rref).then(function (snap) {
            if (!snap.exists()) {
              return;
            }
            var d = snap.data();
            if (d.mode !== 'connect4' || d.status !== 'over' || (me.uid !== d.p1 && me.uid !== d.p2)) {
              return;
            }
            tx.update(me.rref, {
              board: Array(42).fill(''),
              status: d.p2 ? 'playing' : 'waiting',
              turn: d.p1,
              winner: ''
            });
          });
        }).catch(function (e) {
          fourStatus(me, fourError(e), true);
        });
      }
      function shareFourCode() {
        if (!G || G.mode !== 'connect4') {
          return;
        }
        var code = G.code;
        if (navigator.share) {
          navigator.share({ title: 'Connect Four match', text: 'Join my Nightstream Connect Four game with room code: ' + code }).catch(function () {});
        } else if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(code).then(function () {
            window.alert('Room code copied: ' + code);
          }, function () {
            window.prompt('Room code', code);
          });
        } else {
          window.prompt('Room code', code);
        }
      }
      function onlineError(e) {
        if (e && e.code === 'nf') {
          return 'No room with that code.';
        }
        if (e && e.code === 'full') {
          return 'That room already has two players.';
        }
        if (e && e.code === 'taken') {
          return 'That room code is already in use. Try creating another.';
        }
        if (e && e.code === 'wrong') {
          return 'That code belongs to a different game.';
        }
        return fbErr(e);
      }
      function onlineStatus(me, text, bad) {
        var el = sheet.querySelector('.online-status');
        if (el && G === me) {
          el.textContent = text;
          el.className = 'online-status' + (bad ? ' online-error' : '');
        }
      }
      function enterOnlineRoom(code, mode, kind) {
        gameStop();
        quickStop();
        sheet.innerHTML = '<div class="online-bar"><button class="btn" data-act="on" data-v="back" style="margin:0">' + ICON.back + 'Back</button><span class="online-code-label">' + esc(code) + '</span><button class="btn" data-act="on" data-v="share" style="margin:0">' + ICON.share + 'Invite</button></div><div class="online-status">Connecting to room\u2026</div>';
        sheet.style.display = 'flex';
        var me = G = { code: code, off: [], mode: 'online-' + kind, kind: kind, uid: '' };
        fbInit().then(function (F) {
          if (G !== me) {
            return;
          }
          var fs = F.fs, ref = fs.doc(F.db, 'rooms', code), name = fourName(), now = Date.now(), initial = {
              code: code,
              mode: me.mode,
              status: 'waiting',
              p1: F.uid,
              p2: '',
              n1: name,
              n2: '',
              created: now,
              exp: new Date(now + 30 * 86400000)
            };
          me.fs = fs;
          me.db = F.db;
          me.rref = ref;
          me.uid = F.uid;
          me.server = F.server;
          if (kind === 'word') {
            initial.answer = WORD_BANK[Math.floor(Math.random() * WORD_BANK.length)];
            initial.guesses = [];
            initial.turn = F.uid;
          } else if (kind === 'minigolf') {
            initial.hole = 1;
            initial.turn = F.uid;
            initial.scores = {};
            initial.scores[F.uid] = 0;
            initial.balls = {};
            initial.balls[F.uid] = golfStart(1, 0);
          } else if (kind === 'snake') {
            initial.snakes = {};
            initial.snakes[F.uid] = onlineSnakeBody(5, 12, 'right');
            initial.dirs = {};
            initial.dirs[F.uid] = 'right';
            initial.food = onlineSnakeFood(initial.snakes);
            initial.dead = [];
            initial.host = F.uid;
            initial.hostAt = now;
            initial.tick = 0;
          } else {
            initial.round = 0;
            initial.s1 = 0;
            initial.s2 = 0;
            initial.targetAt = 0;
          }
          var setup = mode === 'create' ? fs.runTransaction(F.db, function (tx) {
            return tx.get(ref).then(function (snap) {
              if (snap.exists()) {
                throw { code: 'taken' };
              }
              tx.set(ref, initial);
            });
          }) : fs.runTransaction(F.db, function (tx) {
            return tx.get(ref).then(function (snap) {
              if (!snap.exists()) {
                throw { code: 'nf' };
              }
              var d = snap.data();
              if (d.mode !== me.mode) {
                throw { code: 'wrong' };
              }
              if (d.p1 === F.uid || d.p2 === F.uid) {
                return;
              }
              if (d.status !== 'waiting' || d.p2) {
                throw { code: 'full' };
              }
              var patch = { p2: F.uid, n2: name, status: 'playing' };
              if (kind === 'word') {
                patch.turn = d.p1;
              } else if (kind === 'minigolf') {
                patch.turn = d.p1;
                patch.scores = d.scores || {};
                patch.scores[F.uid] = 0;
                patch.balls = d.balls || {};
                patch.balls[F.uid] = golfStart(1, 1);
              } else if (kind === 'snake') {
                patch.snakes = Object.assign({}, d.snakes || {});
                patch.snakes[F.uid] = onlineSnakeBody(18, 12, 'left');
                patch.dirs = Object.assign({}, d.dirs || {});
                patch.dirs[F.uid] = 'left';
                patch.food = d.food || onlineSnakeFood(patch.snakes);
                patch.dead = [];
                patch.host = d.host || d.p1;
                patch.hostAt = Date.now();
                patch.tick = +d.tick || 0;
              } else {
                patch.round = 1;
                patch.s1 = 0;
                patch.s2 = 0;
                patch.targetAt = Date.now() + 2500 + Math.floor(Math.random() * 2000);
                patch.roundWinner = '';
                patch.nextAt = 0;
              }
              tx.update(ref, patch);
            });
          });
          return setup.then(function () {
            if (G !== me) {
              return;
            }
            me.off.push(fs.onSnapshot(ref, function (snap) {
              if (G !== me) {
                return;
              }
              if (!snap.exists()) {
                onlineStatus(me, 'This room no longer exists.', true);
                return;
              }
              var d = snap.data();
              if (d.mode !== me.mode) {
                onlineStatus(me, 'This code belongs to another game.', true);
                return;
              }
              me.rd = d;
              onlineRender(me);
            }, function (e) {
              onlineStatus(me, onlineError(e), true);
            }));
            if ((kind === 'signal' || kind === 'snake') && !me.localInterval) {
              me.localInterval = setInterval(function () {
                if (kind === 'snake') {
                  onlineSnakeTick(me);
                } else {
                  onlineTick(me);
                }
              }, kind === 'snake' ? 250 : 100);
            }
          });
        }).catch(function (e) {
          onlineStatus(me, onlineError(e), true);
        });
      }
      function onlineAct(v) {
        var p = v.split(':'), action = p[0], kind = p[1];
        if (action === 'new') {
          enterOnlineRoom(newCode(), 'create', kind);
        } else if (action === 'join') {
          var inputEl = root.querySelector('.online-input-' + kind), code = (inputEl && inputEl.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
          if (code.length !== 6) {
            window.alert('Enter the 6-character room code.');
            return;
          }
          enterOnlineRoom(code, 'join', kind);
        } else if (action === 'back') {
          gameStop();
          sheet.innerHTML = '';
          sheet.style.display = 'none';
          paint();
        } else if (action === 'share') {
          shareOnlineCode();
        } else if (action === 'word-again') {
          wordAgain();
        } else if (action === 'golf-again') {
          golfAgain();
        } else if (action === 'signal-tap') {
          signalTap();
        } else if (action === 'react-again') {
          signalAgain();
        } else if (action === 'snake-again') {
          onlineSnakeAgain();
        } else if (action === 'snake-dir') {
          onlineSnakeTurn(kind);
        }
      }
      function onlineSnakeBody(x, y, direction) {
        var dx = direction === 'right' ? -1 : direction === 'left' ? 1 : 0, dy = direction === 'down' ? -1 : direction === 'up' ? 1 : 0;
        return [{ x: x, y: y }, { x: x + dx, y: y + dy }, { x: x + 2 * dx, y: y + 2 * dy }, { x: x + 3 * dx, y: y + 3 * dy }];
      }
      function onlineSnakeFood(snakes) {
        var free = [], x, y;
        for (y = 0; y < 24; y++) {
          for (x = 0; x < 24; x++) {
            var occupied = Object.keys(snakes || {}).some(function (uid) {
              return (snakes[uid] || []).some(function (part) {
                return part.x === x && part.y === y;
              });
            });
            if (!occupied) {
              free.push({ x: x, y: y });
            }
          }
        }
        return free.length ? free[Math.floor(Math.random() * free.length)] : null;
      }
      function onlineSnakeTurn(direction) {
        var me = G, vectors = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
        if (!me || me.kind !== 'snake' || !vectors[direction] || me.directionPending) {
          return;
        }
        me.directionPending = true;
        me.fs.runTransaction(me.db, function (tx) {
          return tx.get(me.rref).then(function (snap) {
            if (!snap.exists()) {
              return;
            }
            var d = snap.data(), snakes = d.snakes || {}, dirs = Object.assign({}, d.dirs || {}), old = dirs[me.uid], opposite = { up: 'down', down: 'up', left: 'right', right: 'left' };
            if (d.mode !== 'online-snake' || d.status !== 'playing' || !snakes[me.uid] || opposite[direction] === old) {
              return;
            }
            dirs[me.uid] = direction;
            tx.update(me.rref, { dirs: dirs });
          });
        }).catch(function (e) {
          onlineStatus(me, onlineError(e), true);
        }).then(function () {
          me.directionPending = false;
        });
      }
      function onlineSnakeAdvance(d) {
        var snakes = d.snakes || {}, dirs = d.dirs || {}, ids = Object.keys(snakes), dead = {}, heads = {}, grows = {}, vectors = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }, food = d.food;
        ids.forEach(function (uid) {
          var body = snakes[uid] || [], direction = vectors[dirs[uid]] ? dirs[uid] : 'right';
          if (!body.length) {
            dead[uid] = true;
            return;
          }
          var head = { x: body[0].x + vectors[direction][0], y: body[0].y + vectors[direction][1] };
          heads[uid] = head;
          grows[uid] = !!food && head.x === food.x && head.y === food.y;
          if (head.x < 0 || head.x >= 24 || head.y < 0 || head.y >= 24) {
            dead[uid] = true;
          }
          var selfBody = body.slice(0, grows[uid] ? body.length : -1);
          if (selfBody.some(function (part) {
            return part.x === head.x && part.y === head.y;
          })) {
            dead[uid] = true;
          }
        });
        for (var i = 0; i < ids.length; i++) {
          for (var j = i + 1; j < ids.length; j++) {
            var a = ids[i], b = ids[j], ah = heads[a], bh = heads[b], ab = snakes[a] || [], bb = snakes[b] || [];
            if (!ah || !bh || dead[a] || dead[b]) {
              continue;
            }
            if (ah.x === bh.x && ah.y === bh.y) {
              if (ab.length === bb.length) {
                dead[a] = true;
                dead[b] = true;
              } else {
                dead[ab.length > bb.length ? b : a] = true;
              }
            } else {
              var hitsB = bb.slice(0, grows[b] ? bb.length : -1).some(function (part) { return part.x === ah.x && part.y === ah.y; });
              var hitsA = ab.slice(0, grows[a] ? ab.length : -1).some(function (part) { return part.x === bh.x && part.y === bh.y; });
              if (hitsB) {
                if (ab.length > bb.length) {
                  dead[b] = true;
                } else {
                  dead[a] = true;
                  if (ab.length === bb.length) {
                    dead[b] = true;
                  }
                }
              }
              if (hitsA) {
                if (bb.length > ab.length) {
                  dead[a] = true;
                } else {
                  dead[b] = true;
                  if (ab.length === bb.length) {
                    dead[a] = true;
                  }
                }
              }
            }
          }
        }
        var next = {}, eaten = false;
        ids.forEach(function (uid) {
          if (dead[uid]) {
            return;
          }
          var tail = (snakes[uid] || []).slice();
          if (!grows[uid]) {
            tail.pop();
          }
          var body = [heads[uid]].concat(tail);
          next[uid] = body;
          if (grows[uid]) {
            eaten = true;
          }
        });
        if (eaten) {
          food = onlineSnakeFood(next);
        }
        var alive = Object.keys(next), status = alive.length <= 1 ? 'over' : 'playing';
        return {
          snakes: next,
          food: food,
          dead: (Array.isArray(d.dead) ? d.dead : []).concat(ids.filter(function (uid) { return !!dead[uid]; })),
          status: status,
          winner: alive.length === 1 ? alive[0] : '',
          hostAt: Date.now(),
          tick: (+d.tick || 0) + 1
        };
      }
      function onlineSnakeTick(me) {
        if (G !== me || !me.rd || me.rd.status !== 'playing' || me.ticking) {
          return;
        }
        var now = Date.now(), d = me.rd;
        if (d.host !== me.uid) {
          if (now - (+d.hostAt || 0) > 1800 && !me.claiming) {
            me.claiming = true;
            me.fs.runTransaction(me.db, function (tx) {
              return tx.get(me.rref).then(function (snap) {
                if (snap.exists()) {
                  var latest = snap.data();
                  if (latest.status === 'playing' && now - (+latest.hostAt || 0) > 1800) {
                    tx.update(me.rref, { host: me.uid, hostAt: now });
                  }
                }
              });
            }).catch(function (e) {
              onlineStatus(me, onlineError(e), true);
            }).then(function () {
              me.claiming = false;
            });
          }
          return;
        }
        me.ticking = true;
        me.fs.runTransaction(me.db, function (tx) {
          return tx.get(me.rref).then(function (snap) {
            if (!snap.exists()) {
              return;
            }
            var latest = snap.data();
            if (latest.status !== 'playing' || latest.host !== me.uid) {
              return;
            }
            tx.update(me.rref, onlineSnakeAdvance(latest));
          });
        }).catch(function (e) {
          onlineStatus(me, onlineError(e), true);
        }).then(function () {
          me.ticking = false;
        });
      }
      function onlineSnakeRender(me) {
        var d = me.rd, snakes = d.snakes || {}, dead = Array.isArray(d.dead) ? d.dead : [], local = me.uid === d.p1 || me.uid === d.p2, text = d.status === 'waiting' ? 'Share this room code and wait for another player.' : d.status === 'over' ? d.winner ? (d.winner === me.uid ? 'You win! Your snake ate the other one.' : esc(d.winner === d.p1 ? d.n1 : d.n2) + ' wins!') : 'Both snakes were eliminated — it’s a tie.' : dead.indexOf(me.uid) >= 0 ? 'Your snake was eaten. Wait for the round to finish.' : 'Use the controls to steer. A longer snake can eat a shorter snake.';
        var html = onlineHeader(me, d) + '<div class="online-status">' + text + '</div><div class="qstats"><span>' + esc(d.n1 || 'Player 1') + ' <b>' + ((snakes[d.p1] || []).length || 0) + '</b></span><span>' + esc(d.n2 || 'Waiting') + ' <b>' + ((snakes[d.p2] || []).length || 0) + '</b></span></div><canvas class="osnake-canvas" width="432" height="432" aria-label="Online snake arena"></canvas>';
        if (d.status === 'playing' && local && dead.indexOf(me.uid) < 0) {
          html += '<div class="osnake-dpad"><span></span><button class="btn" data-act="on" data-v="snake-dir:up" aria-label="Up">\u2191</button><span></span><button class="btn" data-act="on" data-v="snake-dir:left" aria-label="Left">\u2190</button><button class="btn" data-act="on" data-v="snake-dir:down" aria-label="Down">\u2193</button><button class="btn" data-act="on" data-v="snake-dir:right" aria-label="Right">\u2192</button></div>';
        }
        if (d.status === 'over' && local) {
          html += '<div style="text-align:center"><button class="btn pri" data-act="on" data-v="snake-again">Play again</button></div>';
        }
        sheet.innerHTML = html;
        var canvas = sheet.querySelector('.osnake-canvas'), ctx = canvas && canvas.getContext('2d');
        if (!ctx) {
          return;
        }
        ctx.fillStyle = '#0a0c12';
        ctx.fillRect(0, 0, 432, 432);
        if (d.food) {
          ctx.fillStyle = '#ff7a4d';
          ctx.fillRect(d.food.x * 18 + 3, d.food.y * 18 + 3, 12, 12);
        }
        Object.keys(snakes).forEach(function (uid) {
          (snakes[uid] || []).forEach(function (part, i) {
            ctx.fillStyle = uid === d.p1 ? (i ? '#ff7a4d' : '#ffd166') : (i ? '#4388ff' : '#7be0c3');
            ctx.fillRect(part.x * 18 + 1, part.y * 18 + 1, 16, 16);
          });
        });
      }
      function onlineSnakeAgain() {
        var me = G;
        if (!me || me.kind !== 'snake') {
          return;
        }
        me.fs.runTransaction(me.db, function (tx) {
          return tx.get(me.rref).then(function (snap) {
            if (!snap.exists()) {
              return;
            }
            var d = snap.data();
            if (d.status !== 'over' || (me.uid !== d.p1 && me.uid !== d.p2)) {
              return;
            }
            var snakes = {}, dirs = {};
            snakes[d.p1] = onlineSnakeBody(5, 12, 'right');
            dirs[d.p1] = 'right';
            if (d.p2) {
              snakes[d.p2] = onlineSnakeBody(18, 12, 'left');
              dirs[d.p2] = 'left';
            }
            tx.update(me.rref, { snakes: snakes, dirs: dirs, food: onlineSnakeFood(snakes), dead: [], status: d.p2 ? 'playing' : 'waiting', winner: '', host: d.p1, hostAt: Date.now(), tick: 0 });
          });
        }).catch(function (e) {
          onlineStatus(me, onlineError(e), true);
        });
      }
      function onlineRender(me) {
        if (G !== me || !me.rd) {
          return;
        }
        if (me.kind === 'word') {
          wordRender(me);
        } else if (me.kind === 'minigolf') {
          golfRender(me);
        } else if (me.kind === 'snake') {
          onlineSnakeRender(me);
        } else {
          signalRender(me);
        }
      }
      function onlineHeader(me, d) {
        return '<div class="online-bar"><button class="btn" data-act="on" data-v="back" style="margin:0">' + ICON.back + 'Back</button><span class="online-code-label">' + esc(me.code) + '</span><button class="btn" data-act="on" data-v="share" style="margin:0">' + ICON.share + 'Invite</button></div><div class="server-meta">' + esc(serverMessage(me.server)) + '</div><div class="online-players"><span class="' + (me.uid === d.p1 ? 'online-you' : '') + '">' + esc(d.n1 || 'Player 1') + (me.uid === d.p1 ? ' (you)' : '') + '</span><span class="' + (me.uid === d.p2 ? 'online-you' : '') + '">' + esc(d.n2 || 'Waiting for player') + (d.p2 && me.uid === d.p2 ? ' (you)' : '') + '</span></div>';
      }
      function wordRender(me) {
        var d = me.rd, guesses = Array.isArray(d.guesses) ? d.guesses.slice(0, 6) : [], local = me.uid === d.p1 || me.uid === d.p2, can = local && d.status === 'playing' && d.turn === me.uid, text = d.status === 'waiting' ? 'Share the room code and wait for a friend to join.' : d.status === 'over' ? d.winner ? (d.winner === me.uid ? 'You solved it!' : esc(d.winner === d.p1 ? d.n1 : d.n2) + ' solved it!') : 'No guesses left — the word was ' + esc(d.answer) + '.' : can ? 'Your turn: enter a five-letter word.' : 'Waiting for ' + esc(d.turn === d.p1 ? d.n1 : d.n2) + ' to guess.';
        var html = onlineHeader(me, d) + '<div class="online-status">' + text + '</div>';
        if (d.status !== 'waiting') {
          html += '<div class="word-grid">';
          for (var row = 0; row < 6; row++) {
            var g = guesses[row], word = g && typeof g.word === 'string' ? g.word.slice(0, 5) : '', marks = g && Array.isArray(g.result) ? g.result : [];
            for (var col = 0; col < 5; col++) {
              var letter = word.charAt(col), mark = marks[col];
              html += '<span class="word-cell' + (mark === 2 ? ' yes' : mark === 1 ? ' close' : mark === 0 ? ' no' : '') + '">' + esc(letter) + '</span>';
            }
          }
          html += '</div><div class="word-legend">Green = right place \u00b7 Gold = in the word \u00b7 Gray = not in the word</div>';
          if (d.status === 'playing' && can) {
            html += '<form class="word-form"><input class="word-guess" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Your five-letter guess"><button type="submit" class="btn pri">Guess</button></form>';
          }
        }
        if (d.status === 'over' && local) {
          html += '<div style="text-align:center"><button class="btn pri" data-act="on" data-v="word-again">Play again</button></div>';
        }
        sheet.innerHTML = html;
        var form = sheet.querySelector('.word-form');
        if (form) {
          form.addEventListener('submit', function (e) {
            e.preventDefault();
            wordSubmit();
          });
        }
      }
      function wordResult(answer, guess) {
        var marks = [0, 0, 0, 0, 0], left = {}, i, letter;
        for (i = 0; i < 5; i++) {
          if (guess.charAt(i) === answer.charAt(i)) {
            marks[i] = 2;
          } else {
            letter = answer.charAt(i);
            left[letter] = (left[letter] || 0) + 1;
          }
        }
        for (i = 0; i < 5; i++) {
          if (marks[i] === 0) {
            letter = guess.charAt(i);
            if (left[letter]) {
              marks[i] = 1;
              left[letter]--;
            }
          }
        }
        return marks;
      }
      function wordSubmit() {
        var me = G, inputEl = sheet.querySelector('.word-guess'), guess = (inputEl && inputEl.value || '').toLowerCase();
        if (!me || me.kind !== 'word' || !inputEl) {
          return;
        }
        if (WORD_BANK.indexOf(guess) < 0) {
          onlineStatus(me, 'Use a valid five-letter word from the word list.', true);
          return;
        }
        me.fs.runTransaction(me.db, function (tx) {
          return tx.get(me.rref).then(function (snap) {
            if (!snap.exists()) {
              return;
            }
            var d = snap.data(), guesses = Array.isArray(d.guesses) ? d.guesses.slice() : [];
            if (d.mode !== 'online-word' || d.status !== 'playing' || d.turn !== me.uid || guesses.length >= 6) {
              return;
            }
            if (WORD_BANK.indexOf(d.answer) < 0) {
              return;
            }
            if (guesses.some(function (g) {
              return g.word === guess;
            })) {
              throw { code: 'duplicate' };
            }
            var result = wordResult(d.answer, guess), solved = guess === d.answer, over = solved || guesses.length + 1 >= 6;
            guesses.push({ uid: me.uid, word: guess, result: result });
            tx.update(me.rref, {
              guesses: guesses,
              turn: over ? '' : me.uid === d.p1 ? d.p2 : d.p1,
              status: over ? 'over' : 'playing',
              winner: solved ? me.uid : ''
            });
          });
        }).catch(function (e) {
          if (e && e.code === 'duplicate') {
            onlineStatus(me, 'That word has already been guessed.', true);
          } else {
            onlineStatus(me, onlineError(e), true);
          }
        });
      }
      function wordAgain() {
        var me = G;
        if (!me || me.kind !== 'word') {
          return;
        }
        me.fs.runTransaction(me.db, function (tx) {
          return tx.get(me.rref).then(function (snap) {
            if (!snap.exists()) {
              return;
            }
            var d = snap.data();
            if (d.status !== 'over' || (me.uid !== d.p1 && me.uid !== d.p2)) {
              return;
            }
            tx.update(me.rref, {
              answer: WORD_BANK[Math.floor(Math.random() * WORD_BANK.length)],
              guesses: [],
              turn: d.p1,
              status: d.p2 ? 'playing' : 'waiting',
              winner: ''
            });
          });
        }).catch(function (e) {
          onlineStatus(me, onlineError(e), true);
        });
      }
      function shareOnlineCode() {
        if (!G || !G.mode || G.mode.indexOf('online-') !== 0) {
          return;
        }
        var code = G.code;
        if (navigator.share) {
          navigator.share({ title: 'Nightstream game', text: 'Join my game with room code: ' + code }).catch(function () {});
        } else if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(code).then(function () {
            window.alert('Room code copied: ' + code);
          }, function () {
            window.prompt('Room code', code);
          });
        } else {
          window.prompt('Room code', code);
        }
      }
      function golfCourse(hole) {
        var courses = [
          { start: [42, 418], goal: [318, 48], walls: [[92, 286, 172, 16], [205, 145, 118, 16]] },
          { start: [318, 418], goal: [42, 48], walls: [[128, 344, 186, 16], [28, 240, 190, 16], [112, 132, 210, 16]] },
          { start: [42, 418], goal: [318, 48], walls: [[52, 318, 220, 16], [145, 218, 180, 16], [35, 118, 190, 16]] }
        ];
        return courses[(Math.max(1, Math.min(3, hole)) - 1) % courses.length];
      }
      function golfStart(hole, player) {
        var start = golfCourse(hole).start;
        return { x: start[0] + player * (start[0] < 180 ? 20 : -20), y: start[1], strokes: 0, holed: false };
      }
      function golfStatus(d, me) {
        if (d.status === 'waiting') {
          return 'Share the room code and wait for a friend to join.';
        }
        if (d.status === 'over') {
          if (!d.winner) {
            return 'Course complete — it’s a tie!';
          }
          return d.winner === me.uid ? 'Course complete — you win!' : 'Course complete — ' + esc(d.winner === d.p1 ? d.n1 : d.n2) + ' wins!';
        }
        return d.turn === me.uid ? 'Your turn — drag back from your ball and release to shoot.' : 'Waiting for ' + esc(d.turn === d.p1 ? d.n1 : d.n2) + ' to shoot.';
      }
      function golfRender(me) {
        var d = me.rd, scores = d.scores || {}, local = me.uid === d.p1 || me.uid === d.p2, html = onlineHeader(me, d), hole = Math.max(1, Math.min(3, +d.hole || 1));
        html += '<div class="online-status">' + golfStatus(d, me) + '</div><div class="qstats"><span>Hole <b>' + hole + '/3</b></span><span>' + esc(d.n1 || 'Red') + ' <b>' + (+scores[d.p1] || 0) + '</b></span><span>' + esc(d.n2 || 'Yellow') + ' <b>' + (+scores[d.p2] || 0) + '</b></span></div><canvas class="golf-canvas" width="360" height="460" aria-label="Mini golf course"></canvas>';
        if (d.status === 'over' && local) {
          html += '<div style="text-align:center"><button class="btn pri" data-act="on" data-v="golf-again">Play again</button></div>';
        }
        sheet.innerHTML = html;
        me.canvas = sheet.querySelector('.golf-canvas');
        me.ctx = me.canvas && me.canvas.getContext('2d');
        golfDraw(me);
        if (!me.canvas || !me.ctx || d.status !== 'playing' || d.turn !== me.uid || me.moving) {
          return;
        }
        me.canvas.addEventListener('pointerdown', function (e) {
          var ball = me.rd.balls && me.rd.balls[me.uid];
          if (!ball || ball.holed || me.moving || me.rd.status !== 'playing' || me.rd.turn !== me.uid) {
            return;
          }
          var pos = golfPoint(me.canvas, e), dx = pos.x - ball.x, dy = pos.y - ball.y;
          if (dx * dx + dy * dy > 38 * 38) {
            return;
          }
          e.preventDefault();
          try {
            me.canvas.setPointerCapture(e.pointerId);
          } catch (x) {
          }
          me.aim = { x: pos.x, y: pos.y };
          golfDraw(me);
        });
        me.canvas.addEventListener('pointermove', function (e) {
          if (!me.aim) {
            return;
          }
          me.aim = golfPoint(me.canvas, e);
          golfDraw(me);
        });
        function release(e) {
          if (!me.aim) {
            return;
          }
          var ball = me.rd.balls && me.rd.balls[me.uid], pos = golfPoint(me.canvas, e), dx = ball.x - pos.x, dy = ball.y - pos.y, len = Math.sqrt(dx * dx + dy * dy);
          me.aim = null;
          if (len < 8) {
            golfDraw(me);
            return;
          }
          var scale = Math.min(1, 110 / len);
          me.moving = true;
          me.shot = { x: ball.x, y: ball.y, vx: dx * scale * 3.2, vy: dy * scale * 3.2, started: performance.now(), last: performance.now(), holed: false };
          me.localFrame = requestAnimationFrame(function (now) {
            golfFrame(me, now);
          });
        }
        me.canvas.addEventListener('pointerup', release);
        me.canvas.addEventListener('pointercancel', release);
      }
      function golfPoint(canvas, e) {
        var r = canvas.getBoundingClientRect();
        return { x: (e.clientX - r.left) / r.width * 360, y: (e.clientY - r.top) / r.height * 460 };
      }
      function golfDraw(me) {
        if (!me.ctx || !me.canvas) {
          return;
        }
        var ctx = me.ctx, d = me.rd, course = golfCourse(d && d.hole || 1), balls = d && d.balls || {}, shot = me.shot, i, b;
        ctx.clearRect(0, 0, 360, 460);
        ctx.fillStyle = '#17452f';
        ctx.fillRect(0, 0, 360, 460);
        ctx.strokeStyle = 'rgba(255,255,255,.1)';
        ctx.lineWidth = 1;
        for (i = 30; i < 360; i += 30) {
          ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 460); ctx.stroke();
        }
        for (i = 30; i < 460; i += 30) {
          ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(360, i); ctx.stroke();
        }
        ctx.strokeStyle = '#8ed6a4';
        ctx.lineWidth = 4;
        ctx.strokeRect(12, 12, 336, 436);
        course.walls.forEach(function (w) {
          ctx.fillStyle = '#c9aa78';
          ctx.fillRect(w[0], w[1], w[2], w[3]);
          ctx.fillStyle = 'rgba(0,0,0,.18)';
          ctx.fillRect(w[0], w[1] + w[3] - 3, w[2], 3);
        });
        ctx.beginPath();
        ctx.fillStyle = '#101318';
        ctx.arc(course.goal[0], course.goal[1], 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.strokeStyle = '#ece8dc';
        ctx.lineWidth = 2;
        ctx.arc(course.goal[0], course.goal[1], 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ece8dc';
        ctx.fillRect(course.goal[0] + 9, course.goal[1] - 29, 2, 20);
        ctx.fillStyle = '#ff7a4d';
        ctx.beginPath();
        ctx.moveTo(course.goal[0] + 11, course.goal[1] - 29);
        ctx.lineTo(course.goal[0] + 27, course.goal[1] - 24);
        ctx.lineTo(course.goal[0] + 11, course.goal[1] - 19);
        ctx.fill();
        [d && d.p1, d && d.p2].forEach(function (uid, index) {
          b = uid && balls[uid];
          if (!b || !Number.isFinite(+b.x) || !Number.isFinite(+b.y)) {
            return;
          }
          if (uid === me.uid && shot) {
            b = shot;
          }
          if (b.holed) {
            return;
          }
          ctx.beginPath();
          ctx.fillStyle = index ? '#ffd166' : '#ff7a4d';
          ctx.arc(+b.x, +b.y, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#fff';
          ctx.stroke();
          if (uid === me.uid && me.aim) {
            ctx.beginPath();
            ctx.strokeStyle = 'rgba(255,255,255,.85)';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 4]);
            ctx.moveTo(b.x, b.y);
            ctx.lineTo(b.x + (b.x - me.aim.x), b.y + (b.y - me.aim.y));
            ctx.stroke();
            ctx.setLineDash([]);
          }
        });
      }
      function golfFrame(me, now) {
        if (G !== me || !me.moving || !me.shot) {
          return;
        }
        var shot = me.shot, course = golfCourse(me.rd.hole), dt = Math.min(0.04, (now - shot.last) / 1000), oldX = shot.x, oldY = shot.y;
        shot.last = now;
        shot.x += shot.vx * dt;
        shot.y += shot.vy * dt;
        if (shot.x < 20 || shot.x > 340) {
          shot.x = Math.max(20, Math.min(340, shot.x));
          shot.vx *= -0.62;
        }
        if (shot.y < 20 || shot.y > 440) {
          shot.y = Math.max(20, Math.min(440, shot.y));
          shot.vy *= -0.62;
        }
        course.walls.forEach(function (w) {
          if (shot.x + 7 > w[0] && shot.x - 7 < w[0] + w[2] && shot.y + 7 > w[1] && shot.y - 7 < w[1] + w[3]) {
            if (oldX <= w[0] - 7 || oldX >= w[0] + w[2] + 7 || Math.abs(shot.vx) > Math.abs(shot.vy)) {
              shot.x = oldX;
              shot.vx *= -0.62;
            } else {
              shot.y = oldY;
              shot.vy *= -0.62;
            }
          }
        });
        if (Math.hypot(shot.x - course.goal[0], shot.y - course.goal[1]) < 14) {
          shot.x = course.goal[0];
          shot.y = course.goal[1];
          shot.vx = 0;
          shot.vy = 0;
          shot.holed = true;
        }
        var friction = Math.pow(0.982, dt * 60);
        shot.vx *= friction;
        shot.vy *= friction;
        golfDraw(me);
        if (shot.holed || Math.hypot(shot.vx, shot.vy) < 8 || now - shot.started > 10000) {
          me.moving = false;
          me.shot = null;
          me.localFrame = 0;
          golfCommit(me, { x: shot.x, y: shot.y, holed: shot.holed });
          return;
        }
        me.localFrame = requestAnimationFrame(function (next) {
          golfFrame(me, next);
        });
      }
      function golfCommit(me, pos) {
        onlineStatus(me, 'Saving your shot\u2026');
        me.fs.runTransaction(me.db, function (tx) {
          return tx.get(me.rref).then(function (snap) {
            if (!snap.exists()) {
              return;
            }
            var d = snap.data(), balls = d.balls || {}, current = balls[me.uid];
            if (d.mode !== 'online-minigolf' || d.status !== 'playing' || d.turn !== me.uid || !current || current.holed) {
              return;
            }
            balls = Object.assign({}, balls);
            balls[me.uid] = { x: Math.max(20, Math.min(340, pos.x)), y: Math.max(20, Math.min(440, pos.y)), strokes: (+current.strokes || 0) + 1, holed: pos.holed === true };
            var scores = Object.assign({}, d.scores || {});
            scores[me.uid] = (+scores[me.uid] || 0) + 1;
            var done = balls[d.p1] && balls[d.p1].holed && balls[d.p2] && balls[d.p2].holed, nextHole = (+d.hole || 1) + 1, update = { balls: balls, scores: scores };
            if (done && nextHole > 3) {
              update.status = 'over';
              update.turn = '';
              update.winner = scores[d.p1] === scores[d.p2] ? '' : scores[d.p1] < scores[d.p2] ? d.p1 : d.p2;
            } else if (done) {
              update.hole = nextHole;
              update.turn = nextHole % 2 ? d.p1 : d.p2;
              update.balls = {};
              update.balls[d.p1] = golfStart(nextHole, 0);
              update.balls[d.p2] = golfStart(nextHole, 1);
            } else {
              update.turn = me.uid === d.p1 ? d.p2 : d.p1;
            }
            tx.update(me.rref, update);
          });
        }).catch(function (e) {
          onlineStatus(me, onlineError(e), true);
        });
      }
      function golfAgain() {
        var me = G;
        if (!me || me.kind !== 'minigolf') {
          return;
        }
        me.fs.runTransaction(me.db, function (tx) {
          return tx.get(me.rref).then(function (snap) {
            if (!snap.exists()) {
              return;
            }
            var d = snap.data();
            if (d.status !== 'over' || (me.uid !== d.p1 && me.uid !== d.p2)) {
              return;
            }
            var balls = {};
            balls[d.p1] = golfStart(1, 0);
            balls[d.p2] = golfStart(1, 1);
            var scores = {};
            scores[d.p1] = 0;
            scores[d.p2] = 0;
            tx.update(me.rref, { hole: 1, turn: d.p1, status: 'playing', balls: balls, scores: scores, winner: '' });
          });
        }).catch(function (e) {
          onlineStatus(me, onlineError(e), true);
        });
      }
      function signalRender(me) {
        var d = me.rd, local = me.uid === d.p1 || me.uid === d.p2, score1 = +d.s1 || 0, score2 = +d.s2 || 0, text = d.status === 'waiting' ? 'Share this room code and wait for an opponent.' : d.status === 'over' ? d.winner ? (d.winner === me.uid ? 'You won the match!' : esc(d.winner === d.p1 ? d.n1 : d.n2) + ' won the match.') : 'The match is a tie.' : d.status === 'result' ? (d.roundWinner ? esc(d.roundWinner === d.p1 ? d.n1 : d.n2) + ' won that round.' : 'Round complete.') : 'Wait for the signal, then tap as fast as you can.';
        var html = onlineHeader(me, d) + '<div class="qstats"><span>Round <b>' + (+d.round || 0) + '/5</b></span><span>' + esc(d.n1 || 'Player 1') + ' <b>' + score1 + '</b></span><span>' + esc(d.n2 || 'Waiting') + ' <b>' + score2 + '</b></span></div><div class="online-status">' + text + '</div>';
        if (d.status === 'playing' && local) {
          html += '<div class="signal-wrap"><button class="signal-lamp" data-act="on" data-v="signal-tap" disabled>Wait…</button></div>';
        } else if (d.status === 'over' && local) {
          html += '<div style="text-align:center"><button class="btn pri" data-act="on" data-v="react-again">Play again</button></div>';
        }
        sheet.innerHTML = html;
        onlineTick(me);
      }
      function onlineTick(me) {
        if (G !== me || !me.rd || me.kind !== 'signal') {
          return;
        }
        var d = me.rd, now = Date.now(), statusEl = sheet.querySelector('.online-status'), button = sheet.querySelector('.signal-lamp');
        if (d.status === 'playing' && button) {
          if (now >= d.targetAt) {
            button.disabled = false;
            button.textContent = 'TAP!';
            button.classList.add('ready');
          } else {
            button.disabled = true;
            button.textContent = 'Wait…';
            if (statusEl) {
              statusEl.textContent = 'Get ready…';
            }
          }
        } else if (d.status === 'result' && now >= d.nextAt && !me.advancing) {
          signalAdvance(me);
        }
      }
      function signalTap() {
        var me = G;
        if (!me || me.kind !== 'signal') {
          return;
        }
        me.fs.runTransaction(me.db, function (tx) {
          return tx.get(me.rref).then(function (snap) {
            if (!snap.exists()) {
              return;
            }
            var d = snap.data(), now = Date.now();
            if (d.mode !== 'online-signal' || d.status !== 'playing' || now < d.targetAt || (me.uid !== d.p1 && me.uid !== d.p2)) {
              return;
            }
            var s1 = (+d.s1 || 0) + (me.uid === d.p1 ? 1 : 0), s2 = (+d.s2 || 0) + (me.uid === d.p2 ? 1 : 0), finished = s1 >= 3 || s2 >= 3 || d.round >= 5;
            tx.update(me.rref, {
              s1: s1,
              s2: s2,
              status: finished ? 'over' : 'result',
              roundWinner: me.uid,
              winner: finished ? s1 === s2 ? '' : s1 > s2 ? d.p1 : d.p2 : '',
              nextAt: finished ? 0 : now + 1800
            });
          });
        }).catch(function (e) {
          onlineStatus(me, onlineError(e), true);
        });
      }
      function signalAdvance(me) {
        if (me.advancing || G !== me) {
          return;
        }
        me.advancing = true;
        me.fs.runTransaction(me.db, function (tx) {
          return tx.get(me.rref).then(function (snap) {
            if (!snap.exists()) {
              return;
            }
            var d = snap.data(), now = Date.now();
            if (d.mode !== 'online-signal' || d.status !== 'result' || now < d.nextAt) {
              return;
            }
            tx.update(me.rref, {
              status: 'playing',
              round: d.round + 1,
              roundWinner: '',
              targetAt: now + 2500 + Math.floor(Math.random() * 2000),
              nextAt: 0
            });
          });
        }).catch(function (e) {
          onlineStatus(me, onlineError(e), true);
        }).then(function () {
          me.advancing = false;
        });
      }
      function signalAgain() {
        var me = G;
        if (!me || me.kind !== 'signal') {
          return;
        }
        me.fs.runTransaction(me.db, function (tx) {
          return tx.get(me.rref).then(function (snap) {
            if (!snap.exists()) {
              return;
            }
            var d = snap.data();
            if (d.status !== 'over' || (me.uid !== d.p1 && me.uid !== d.p2)) {
              return;
            }
            tx.update(me.rref, { status: 'playing', round: 1, s1: 0, s2: 0, roundWinner: '', winner: '', targetAt: Date.now() + 2500 + Math.floor(Math.random() * 2000), nextAt: 0 });
          });
        }).catch(function (e) {
          onlineStatus(me, onlineError(e), true);
        });
      }
      function quickHtml() {
        var q = QUICK, game = QUICK_GAMES.filter(function (g) {
          return g.id === q.id;
        })[0];
        var html = '<div class="qhead"><button class="btn" data-act="q" data-v="back">Back</button><h2>' + game.title + '</h2><span></span></div><section class="qplay"><p>' + game.detail + '</p><div class="qstats"><span>Score <b data-q-score>' + q.score + '</b></span><span>Best <b data-q-best>' + (+QHS[q.id] || 0) + '</b></span>';
        if (q.id === 'words') {
          html += '<span>Time <b data-q-time>' + (q.running ? Math.max(0, Math.ceil((q.endsAt - Date.now()) / 1000)) : 30) + '</b></span>';
        }
        html += '</div>';
        if (q.id === 'astro') {
          html += '<canvas class="q-canvas" width="360" height="420" aria-label="Asteroid field"></canvas><div class="q-controls"><button class="btn" data-act="q" data-v="left" aria-label="Move left">\u2190</button><button class="btn" data-act="q" data-v="right" aria-label="Move right">\u2192</button></div><div class="q-status" data-q-status></div>';
        } else if (q.id === 'sequence') {
          html += '<div class="q-sequence">' + [0, 1, 2, 3].map(function (i) {
            return '<button class="q-pad q-pad-' + i + '" data-act="q" data-v="press:' + i + '" aria-label="Color ' + (i + 1) + '"></button>';
          }).join('') + '</div><div class="q-status" data-q-status>' + (q.running ? 'Watch the pattern, then repeat it.' : 'Each round adds one color.') + '</div>';
        } else if (q.id === 'snake') {
          html += '<canvas class="q-snake" width="320" height="320" aria-label="Snake game board"></canvas><div class="q-dpad"><span></span><button class="btn" data-act="q" data-v="dir:up" aria-label="Up">\u2191</button><span></span><button class="btn" data-act="q" data-v="dir:left" aria-label="Left">\u2190</button><button class="btn" data-act="q" data-v="dir:down" aria-label="Down">\u2193</button><button class="btn" data-act="q" data-v="dir:right" aria-label="Right">\u2192</button></div><div class="q-status" data-q-status>' + (q.running ? 'Use arrow keys, WASD, or the controls.' : 'Eat food and avoid the walls and your tail.') + '</div>';
        } else {
          html += '<p class="q-prompt" data-q-prompt>' + (q.running ? q.word : 'Ready?') + '</p><div class="q-word"><input class="q-word-input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type the word" ' + (q.running ? '' : 'disabled') + '><button class="btn pri" data-act="q" data-v="submit" ' + (q.running ? '' : 'disabled') + '>Enter</button></div><div class="q-status" data-q-status>' + (q.running ? 'Streak: ' + q.streak : 'Correct words build your score.') + '</div>';
        }
        if (!q.running) {
          html += '<div class="q-status' + (q.over ? ' bad' : '') + '">' + (q.over ? 'Run over! Final score: ' + q.score : 'Ready when you are.') + '</div><div style="text-align:center"><button class="btn pri" data-act="q" data-v="start">' + (q.over ? 'Play again' : 'Start') + '</button></div>';
        }
        return html + '</section>';
      }
      function quickAct(v) {
        var p = v.split(':'), a = p[0], x = p[1];
        if (a === 'play') {
          quickStop();
          QUICK = { id: x, score: 0, running: false, over: false };
          paint();
        } else if (a === 'back') {
          quickStop();
          paint();
        } else if (a === 'start') {
          quickStart();
        } else if (a === 'left' || a === 'right') {
          quickMove(a === 'left' ? -1 : 1);
        } else if (a === 'dir') {
          quickSnakeTurn(x);
        } else if (a === 'press') {
          quickPress(+x);
        } else if (a === 'submit') {
          quickSubmit();
        }
      }
      function quickClearTimers() {
        if (!QUICK) {
          return;
        }
        if (QUICK.frame) {
          cancelAnimationFrame(QUICK.frame);
          QUICK.frame = 0;
        }
        if (QUICK.timer) {
          clearTimeout(QUICK.timer);
          QUICK.timer = 0;
        }
        if (QUICK.interval) {
          clearInterval(QUICK.interval);
          QUICK.interval = 0;
        }
      }
      function quickStop() {
        quickClearTimers();
        QUICK = null;
      }
      function quickBest() {
        if (QUICK.score > (+QHS[QUICK.id] || 0)) {
          QHS[QUICK.id] = QUICK.score;
          save('arcadeScores', QHS);
          var bestEl = main.querySelector('[data-q-best]');
          if (bestEl) {
            bestEl.textContent = QUICK.score;
          }
        }
      }
      function quickEnd() {
        if (!QUICK || !QUICK.running) {
          return;
        }
        quickClearTimers();
        QUICK.running = false;
        QUICK.over = true;
        quickBest();
        paint();
      }
      function quickStart() {
        var q = QUICK;
        if (!q) {
          return;
        }
        quickClearTimers();
        q.score = 0;
        q.running = true;
        q.over = false;
        if (q.id === 'astro') {
          q.lane = 2;
          q.rocks = [];
          q.stars = [];
          for (var i = 0; i < 36; i++) {
            q.stars.push({ x: Math.random() * 360, y: Math.random() * 420 });
          }
          paint();
          q.canvas = main.querySelector('.q-canvas');
          q.ctx = q.canvas && q.canvas.getContext('2d');
          if (!q.ctx) {
            q.running = false;
            var statusEl = main.querySelector('.q-status');
            if (statusEl) {
              statusEl.textContent = 'Canvas is unavailable in this browser.';
            }
            return;
          }
          q.startedAt = q.last = q.lastSpawn = performance.now();
          q.frame = requestAnimationFrame(quickAstroFrame);
        } else if (q.id === 'sequence') {
          q.sequence = [Math.floor(Math.random() * 4)];
          q.step = 0;
          paint();
          quickPlaySequence(0);
        } else if (q.id === 'snake') {
          q.snake = [{ x: 8, y: 10 }, { x: 7, y: 10 }, { x: 6, y: 10 }];
          q.direction = 'right';
          q.nextDirection = 'right';
          q.food = quickSnakeFood(q.snake);
          paint();
          q.canvas = main.querySelector('.q-snake');
          q.ctx = q.canvas && q.canvas.getContext('2d');
          if (!q.ctx) {
            q.running = false;
            var snakeStatus = main.querySelector('.q-status');
            if (snakeStatus) {
              snakeStatus.textContent = 'Canvas is unavailable in this browser.';
            }
            return;
          }
          quickSnakeDraw(q);
          q.interval = setInterval(function () {
            quickSnakeStep(q);
          }, 125);
        } else {
          q.word = quickWord();
          q.streak = 0;
          q.endsAt = Date.now() + 30000;
          paint();
          var wordInput = main.querySelector('.q-word-input');
          if (wordInput) {
            wordInput.focus();
          }
          q.interval = setInterval(function () {
            if (!QUICK || QUICK !== q) {
              return;
            }
            var left = Math.max(0, Math.ceil((q.endsAt - Date.now()) / 1000));
            var timer = main.querySelector('[data-q-time]');
            if (timer) {
              timer.textContent = left;
            }
            if (!left) {
              quickEnd();
            }
          }, 200);
        }
      }
      function quickAstroFrame(now) {
        var q = QUICK, ctx, dt, elapsed, speed, laneX, i, rock, hit = false;
        if (!q || !q.running || q.id !== 'astro') {
          return;
        }
        ctx = q.ctx;
        dt = Math.min(60, now - q.last);
        q.last = now;
        elapsed = (now - q.startedAt) / 1000;
        q.score = Math.floor(elapsed);
        speed = 125 + Math.min(180, q.score * 3);
        if (now - q.lastSpawn > Math.max(260, 720 - q.score * 5)) {
          q.rocks.push({ lane: Math.floor(Math.random() * 5), y: -16, r: 9 + Math.random() * 6 });
          q.lastSpawn = now;
        }
        q.rocks.forEach(function (r) {
          r.y += speed * dt / 1000;
          if (r.lane === q.lane && Math.abs(r.y - 370) < r.r + 10) {
            hit = true;
          }
        });
        q.rocks = q.rocks.filter(function (r) {
          return r.y < 440;
        });
        ctx.clearRect(0, 0, 360, 420);
        ctx.fillStyle = '#0a0c12';
        ctx.fillRect(0, 0, 360, 420);
        ctx.fillStyle = '#8f8b80';
        q.stars.forEach(function (s) {
          ctx.globalAlpha = 0.35 + (s.x % 5) / 10;
          ctx.fillRect(s.x, s.y, 2, 2);
        });
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#262c3f';
        ctx.lineWidth = 1;
        for (i = 1; i < 5; i++) {
          ctx.beginPath();
          ctx.moveTo(i * 72, 0);
          ctx.lineTo(i * 72, 420);
          ctx.stroke();
        }
        q.rocks.forEach(function (r) {
          laneX = r.lane * 72 + 36;
          ctx.fillStyle = '#ff7a4d';
          ctx.beginPath();
          ctx.arc(laneX, r.y, r.r, 0, Math.PI * 2);
          ctx.fill();
        });
        laneX = q.lane * 72 + 36;
        ctx.fillStyle = '#7be0c3';
        ctx.beginPath();
        ctx.moveTo(laneX, 350);
        ctx.lineTo(laneX - 13, 386);
        ctx.lineTo(laneX + 13, 386);
        ctx.closePath();
        ctx.fill();
        var scoreEl = main.querySelector('[data-q-score]');
        if (scoreEl) {
          scoreEl.textContent = q.score;
        }
        if (hit) {
          quickEnd();
          return;
        }
        q.frame = requestAnimationFrame(quickAstroFrame);
      }
      function quickMove(delta) {
        if (!QUICK || QUICK.id !== 'astro' || !QUICK.running) {
          return;
        }
        QUICK.lane = Math.max(0, Math.min(4, QUICK.lane + delta));
      }
      function quickSnakeFood(snake) {
        var free = [], x, y;
        for (y = 0; y < 20; y++) {
          for (x = 0; x < 20; x++) {
            if (!snake.some(function (part) {
              return part.x === x && part.y === y;
            })) {
              free.push({ x: x, y: y });
            }
          }
        }
        return free.length ? free[Math.floor(Math.random() * free.length)] : null;
      }
      function quickSnakeDraw(q) {
        if (!q.ctx) {
          return;
        }
        var ctx = q.ctx, size = 16;
        ctx.fillStyle = '#0a0c12';
        ctx.fillRect(0, 0, 320, 320);
        if (q.food) {
          ctx.fillStyle = '#ff7a4d';
          ctx.fillRect(q.food.x * size + 2, q.food.y * size + 2, size - 4, size - 4);
        }
        q.snake.forEach(function (part, i) {
          ctx.fillStyle = i ? '#39c98a' : '#7be0c3';
          ctx.fillRect(part.x * size + 1, part.y * size + 1, size - 2, size - 2);
        });
      }
      function quickSnakeTurn(direction) {
        var q = QUICK;
        if (!q || q.id !== 'snake' || !q.running) {
          return;
        }
        var reverse = { up: 'down', down: 'up', left: 'right', right: 'left' };
        if (reverse[direction] !== q.nextDirection) {
          q.nextDirection = direction;
        }
      }
      function quickSnakeStep(q) {
        if (QUICK !== q || !q.running) {
          return;
        }
        q.direction = q.nextDirection;
        var vector = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[q.direction], head = { x: q.snake[0].x + vector[0], y: q.snake[0].y + vector[1] }, eating = head.x === q.food.x && head.y === q.food.y;
        if (head.x < 0 || head.x >= 20 || head.y < 0 || head.y >= 20 || q.snake.slice(0, eating ? q.snake.length : -1).some(function (part) {
          return part.x === head.x && part.y === head.y;
        })) {
          quickEnd();
          return;
        }
        q.snake.unshift(head);
        if (eating) {
          q.score++;
          q.food = quickSnakeFood(q.snake);
          quickBest();
          var scoreEl = main.querySelector('[data-q-score]');
          if (scoreEl) {
            scoreEl.textContent = q.score;
          }
          if (!q.food) {
            quickSnakeDraw(q);
            quickEnd();
            return;
          }
        } else {
          q.snake.pop();
        }
        quickSnakeDraw(q);
      }
      function quickPlaySequence(i) {
        var q = QUICK, pads;
        if (!q || !q.running || q.id !== 'sequence') {
          return;
        }
        q.step = undefined;
        if (i >= q.sequence.length) {
          q.step = 0;
          var statusEl = main.querySelector('[data-q-status]');
          if (statusEl) {
            statusEl.textContent = 'Your turn — repeat the pattern.';
          }
          return;
        }
        pads = main.querySelectorAll('.q-pad');
        if (pads[q.sequence[i]]) {
          pads[q.sequence[i]].classList.add('flash');
        }
        q.timer = setTimeout(function () {
          if (!QUICK || QUICK !== q) {
            return;
          }
          pads = main.querySelectorAll('.q-pad');
          for (var j = 0; j < pads.length; j++) {
            pads[j].classList.remove('flash');
          }
          q.timer = setTimeout(function () {
            quickPlaySequence(i + 1);
          }, 180);
        }, 360);
      }
      function quickPress(index) {
        var q = QUICK;
        if (!q || q.id !== 'sequence' || !q.running || q.step === undefined) {
          return;
        }
        if (q.sequence[q.step] !== index) {
          quickEnd();
          return;
        }
        q.step++;
        if (q.step >= q.sequence.length) {
          q.score++;
          quickBest();
          q.sequence.push(Math.floor(Math.random() * 4));
          var scoreEl = main.querySelector('[data-q-score]');
          var statusEl = main.querySelector('[data-q-status]');
          if (scoreEl) {
            scoreEl.textContent = q.score;
          }
          if (statusEl) {
            statusEl.textContent = 'Nice! Watch the next pattern.';
          }
          q.step = undefined;
          q.timer = setTimeout(function () {
            quickPlaySequence(0);
          }, 500);
        }
      }
      function quickWord() {
        var words = ['planet', 'comet', 'nebula', 'rocket', 'orbit', 'meteor', 'galaxy', 'cosmos', 'satellite', 'eclipse', 'puzzle', 'rhythm', 'lantern', 'whisper', 'thunder', 'journey', 'velvet', 'cactus', 'marble', 'breeze', 'harbor', 'silver', 'jungle', 'riddle', 'compass', 'sunrise', 'dragon', 'pocket', 'island', 'magnet', 'circus', 'mirror', 'pencil', 'cookie', 'guitar', 'rainbow', 'turtle', 'rocketship', 'starlight', 'pineapple'];
        return words[Math.floor(Math.random() * words.length)];
      }
      function quickSubmit() {
        var q = QUICK, inputEl = main.querySelector('.q-word-input');
        if (!q || q.id !== 'words' || !q.running || !inputEl) {
          return;
        }
        var statusEl = main.querySelector('[data-q-status]');
        if (inputEl.value.trim().toLowerCase() === q.word) {
          q.streak++;
          q.score += q.word.length + Math.floor(q.streak / 3) * 2;
          q.word = quickWord();
          main.querySelector('[data-q-prompt]').textContent = q.word;
          statusEl.textContent = 'Streak: ' + q.streak;
          statusEl.className = 'q-status';
        } else {
          q.streak = 0;
          q.score = Math.max(0, q.score - 1);
          statusEl.textContent = 'Not quite — streak reset.';
          statusEl.className = 'q-status bad';
        }
        inputEl.value = '';
        var scoreEl = main.querySelector('[data-q-score]');
        if (scoreEl) {
          scoreEl.textContent = q.score;
        }
        quickBest();
        inputEl.focus();
      }
      function shareCode() {
        if (!G) {
          return;
        }
        var t = 'Join my Drawpoint room in Nightstream. Code: ' + G.code;
        if (navigator.share) {
          navigator.share({
            title: 'Drawpoint room',
            text: t
          }).catch(function () {
          });
        } else if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(G.code).then(function () {
            window.alert('Code copied: ' + G.code);
          }, function () {
            window.prompt('Room code', G.code);
          });
        } else {
          window.prompt('Room code', G.code);
        }
      }
      function clearRoom() {
        var me = G;
        if (!me || !me.ready || me.rd && me.rd.mode === 'guess') {
          return;
        }
        if (!window.confirm(me.code === 'PUBLIC' ? 'Clear the public canvas for everyone?' : 'Clear the canvas for everyone in this room?')) {
          return;
        }
        me.fs.updateDoc(me.rref, { epoch: me.fs.increment(1) }).catch(function (e) {
          status(me, fbErr(e), 1);
        });
      }
      function status(me, t, bad) {
        var el = sheet.querySelector('.dst');
        if (el && G === me) {
          me.err = bad ? 1 : 0;
          el.textContent = t;
          el.style.color = bad ? '#ffb199' : '#8f8b80';
        }
      }
      function gameStop() {
        shortsStop();
        var me = G;
        if (!me) {
          return;
        }
        G = null;
        if (me.localInterval) {
          clearInterval(me.localInterval);
        }
        if (me.localFrame) {
          cancelAnimationFrame(me.localFrame);
        }
        me.off.forEach(function (f) {
          f();
        });
        try {
          if (me.unR) {
            me.unR();
          }
        } catch (e) {
        }
        try {
          if (me.unS) {
            me.unS();
          }
        } catch (e) {
        }
      }
      function paintStroke(me, s) {
        var cx = me.cx, p = s.p, k = me.cs / 1000, i;
        cx.strokeStyle = s.c;
        cx.lineWidth = s.w * k;
        cx.lineCap = 'round';
        cx.lineJoin = 'round';
        cx.beginPath();
        cx.moveTo(p[0] * k, p[1] * k);
        for (i = 2; i + 1 < p.length; i += 2) {
          cx.lineTo(p[i] * k, p[i + 1] * k);
        }
        cx.stroke();
      }
      function redraw(me) {
        me.cx.fillStyle = ST_BG;
        me.cx.fillRect(0, 0, me.cs, me.cs);
        me.st.forEach(function (s) {
          paintStroke(me, s);
        });
      }
      function clean(d) {
        if (!d || !Array.isArray(d.p)) {
          return null;
        }
        var p = d.p.slice(0, 200).map(function (n) {
          n = +n;
          return isFinite(n) ? Math.max(0, Math.min(1000, n)) : 0;
        });
        if (p.length < 4) {
          return null;
        }
        return {
          c: typeof d.c === 'string' && /^#[0-9a-fA-F]{6}$/.test(d.c) ? d.c : '#ece8dc',
          w: Math.max(1, Math.min(60, +d.w || 8)),
          p: p,
          ts: +d.ts || 0
        };
      }
      var WORDS = [
        'cat',
        'goon',
        'dog',
        'house',
        'tree',
        'car',
        'sun',
        'moon',
        'star',
        'fish',
        'bird',
        'boat',
        'apple',
        'pizza',
        'flower',
        'bridge',
        'rocket',
        'robot',
        'castle',
        'dragon',
        'guitar',
        'camera',
        'clock',
        'key',
        'door',
        'chair',
        'table',
        'lamp',
        'book',
        'phone',
        'cake',
        'banana',
        'snake',
        'spider',
        'rabbit',
        'horse',
        'whale',
        'shark',
        'turtle',
        'penguin',
        'owl',
        'bee',
        'butterfly',
        'mountain',
        'island',
        'volcano',
        'rainbow',
        'cloud',
        'rain',
        'snowman',
        'umbrella',
        'bicycle',
        'train',
        'plane',
        'truck',
        'anchor',
        'crown',
        'sword',
        'shield',
        'ghost',
        'pirate',
        'wizard',
        'mermaid',
        'alien',
        'ladder',
        'hammer',
        'scissors',
        'glasses',
        'hat',
        'shoe',
        'sock',
        'backpack',
        'balloon',
        'candle',
        'drum',
        'piano',
        'trumpet',
        'kite',
        'tent',
        'campfire',
        'cactus',
        'mushroom',
        'carrot',
        'cheese',
        'burger',
        'donut',
        'coffee',
        'teapot',
        'bed',
        'toothbrush',
        'mirror',
        'window',
        'fence',
        'windmill',
        'lighthouse',
        'tractor',
        'helicopter',
        'submarine',
        'skateboard',
        'football',
        'trophy'
      ];
      function wh(s, str) {
        var h1 = 3735928559, h2 = 1103547991, i, ch;
        str = s + str;
        for (i = 0; i < str.length; i++) {
          ch = str.charCodeAt(i);
          h1 = Math.imul(h1 ^ ch, 2654435761);
          h2 = Math.imul(h2 ^ ch, 1597334677);
        }
        h1 = Math.imul(h1 ^ h1 >>> 16, 2246822507) ^ Math.imul(h2 ^ h2 >>> 13, 3266489909);
        h2 = Math.imul(h2 ^ h2 >>> 16, 2246822507) ^ Math.imul(h1 ^ h1 >>> 13, 3266489909);
        return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
      }
      function enterRoom(code, mode) {
        gameStop();
        var pub = code === 'PUBLIC';
        sheet.innerHTML = '<div class="gbar"><button class="btn" data-act="ar" data-v="back" style="margin:0">' + ICON.back + 'Back</button><span class="gsc">' + (pub ? 'PUBLIC' : esc(code)) + '</span><span style="display:flex">' + (pub ? '' : '<button class="btn" data-act="ar" data-v="share" style="margin:0 6px 0 0">' + ICON.share + '</button>') + '<button class="btn clrb" data-act="ar" data-v="clear" style="margin:0">Clear</button></span></div><div class="server-meta">Connecting to Server ' + (SERVER_PREF === 'server2' ? '2' : '1') + '\u2026</div><div class="dst">Connecting\u2026</div><div class="gbox"><canvas class="gc"></canvas><div class="gov"></div></div><div class="gl"></div><div class="dpanel"></div>';
        sheet.style.display = 'flex';
        var box = sheet.querySelector('.gbox'), cv = sheet.querySelector('.gc'), panel = sheet.querySelector('.dpanel'), me = G = {
            code: code,
            off: [],
            st: [],
            mine: {},
            epoch: -1,
            cur: null,
            color: COLORS[0],
            w: 10,
            cs: 0,
            cx: cv.getContext('2d'),
            ready: false,
            rd: null,
            pl: {},
            gs: [],
            done: {},
            role: '',
            okey: '',
            advAt: 0
          };
        function on(el, ev, fn, o) {
          el.addEventListener(ev, fn, o);
          me.off.push(function () {
            el.removeEventListener(ev, fn, o);
          });
        }
        function toolsHtml() {
          return '<div class="dtools">' + COLORS.map(function (c) {
            return '<button class="dc' + (me.color === c ? ' on' : '') + '" data-c="' + c + '" style="background:' + c + '" aria-label="Color"></button>';
          }).join('') + SIZES.map(function (w) {
            return '<button class="ds' + (me.w === w ? ' on' : '') + '" data-w="' + w + '" aria-label="Size"><i style="width:' + (w * 0.7 + 3) + 'px;height:' + (w * 0.7 + 3) + 'px"></i></button>';
          }).join('') + '<button class="de' + (me.color === ST_BG ? ' on' : '') + '" data-c="' + ST_BG + '">Erase</button></div>';
        }
        function setRole(r) {
          if (me.role === r) {
            return;
          }
          me.role = r;
          panel.innerHTML = r === 'tools' ? toolsHtml() : r === 'guess' ? '<form class="gf"><input class="gi" maxlength="30" placeholder="Waiting\u2026" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" disabled><button class="btn pri" type="submit" style="margin:0">Guess</button></form>' : '';
        }
        setRole('tools');
        function canDraw() {
          var d = me.rd;
          if (!me.ready) {
            return false;
          }
          if (d && d.mode === 'guess') {
            return d.phase === 'draw' && d.drawer === me.uid && Date.now() < d.endsAt + 500;
          }
          return true;
        }
        function fit() {
          var s = Math.floor(Math.min(box.clientWidth - 8, box.clientHeight - 8)), dpr = Math.min(window.devicePixelRatio || 1, 2);
          if (s < 50) {
            s = 50;
          }
          me.cs = s;
          cv.width = s * dpr;
          cv.height = s * dpr;
          cv.style.width = s + 'px';
          cv.style.height = s + 'px';
          me.cx.setTransform(dpr, 0, 0, dpr, 0, 0);
          redraw(me);
        }
        fit();
        on(window, 'resize', fit);
        on(box, 'touchmove', function (e) {
          e.preventDefault();
        }, { passive: false });
        on(panel, 'click', function (e) {
          var t = e.target.closest ? e.target.closest('button') : null;
          if (!t) {
            return;
          }
          var c = t.getAttribute('data-c'), w = t.getAttribute('data-w'), i, list;
          if (c) {
            me.color = c;
            list = panel.querySelectorAll('[data-c]');
          } else if (w) {
            me.w = +w;
            list = panel.querySelectorAll('[data-w]');
          } else {
            return;
          }
          for (i = 0; i < list.length; i++) {
            list[i].classList.remove('on');
          }
          t.classList.add('on');
        });
        on(panel, 'submit', function (e) {
          e.preventDefault();
          var gi = panel.querySelector('.gi');
          if (gi && !gi.disabled) {
            submitGuess(gi.value);
            gi.value = '';
          }
        });
        function pos(e) {
          var r = cv.getBoundingClientRect();
          return [
            Math.max(0, Math.min(1000, Math.round((e.clientX - r.left) / r.width * 1000))),
            Math.max(0, Math.min(1000, Math.round((e.clientY - r.top) / r.height * 1000)))
          ];
        }
        function send(p) {
          var ref = me.fs.doc(me.fs.collection(me.rref, 'strokes')), s = {
              uid: me.uid,
              c: me.curColor,
              w: me.curW,
              p: p,
              e: me.epoch,
              ts: Date.now(),
              exp: new Date(Date.now() + 14 * 86400000)
            };
          me.mine[ref.id] = 1;
          me.st.push({
            c: s.c,
            w: s.w,
            p: p,
            ts: s.ts
          });
          me.fs.setDoc(ref, s).catch(function (e) {
            status(me, fbErr(e), 1);
          });
        }
        function seg(a, b) {
          var k = me.cs / 1000, cx = me.cx;
          cx.strokeStyle = me.curColor;
          cx.lineWidth = me.curW * k;
          cx.lineCap = 'round';
          cx.beginPath();
          cx.moveTo(a[0] * k, a[1] * k);
          cx.lineTo(b[0] * k, b[1] * k);
          cx.stroke();
        }
        on(cv, 'pointerdown', function (e) {
          if (!canDraw() || me.cur) {
            return;
          }
          e.preventDefault();
          try {
            cv.setPointerCapture(e.pointerId);
          } catch (x) {
          }
          var q = pos(e);
          me.curColor = me.color;
          me.curW = me.w;
          me.cur = {
            id: e.pointerId,
            p: [
              q[0],
              q[1]
            ]
          };
          seg(q, [
            q[0] + 0.01,
            q[1]
          ]);
        });
        on(cv, 'pointermove', function (e) {
          var c = me.cur;
          if (!c || e.pointerId !== c.id) {
            return;
          }
          var q = pos(e), n = c.p.length, l = [
              c.p[n - 2],
              c.p[n - 1]
            ];
          if (Math.abs(q[0] - l[0]) + Math.abs(q[1] - l[1]) < 2) {
            return;
          }
          c.p.push(q[0], q[1]);
          seg(l, q);
          if (c.p.length >= 80) {
            send(c.p);
            c.p = [
              q[0],
              q[1]
            ];
          }
        });
        function up(e) {
          var c = me.cur;
          if (!c || e.pointerId !== c.id) {
            return;
          }
          me.cur = null;
          if (c.p.length < 4) {
            c.p = c.p.concat([
              Math.min(1000, c.p[0] + 1),
              c.p[1]
            ]);
          }
          send(c.p);
        }
        on(cv, 'pointerup', up);
        on(cv, 'pointercancel', up);
        function nm(u) {
          return me.pl[u] && me.pl[u].n || 'Player';
        }
        function act() {
          var now = Date.now(), a = [];
          Object.keys(me.pl).forEach(function (u) {
            if (me.pl[u].seen > now - 35000 || u === me.uid) {
              a.push(u);
            }
          });
          if (a.indexOf(me.uid) < 0) {
            a.push(me.uid);
          }
          a.sort();
          return a;
        }
        function scores() {
          var sc = {}, seen = {}, rows;
          act().forEach(function (u) {
            sc[u] = 0;
          });
          me.gs.forEach(function (x) {
            var k = x.uid + ':' + x.r;
            if (!x.ok || seen[k]) {
              return;
            }
            seen[k] = 1;
            sc[x.uid] = (sc[x.uid] || 0) + (+x.pts || 0);
            sc[x.d] = (sc[x.d] || 0) + 15;
          });
          rows = Object.keys(sc).map(function (u) {
            return [
              u,
              sc[u]
            ];
          });
          rows.sort(function (a, b) {
            return b[1] - a[1];
          });
          return rows;
        }
        function board() {
          return scores().map(function (r, i) {
            return '<p>' + (i + 1) + '. ' + esc(nm(r[0])) + ' \u2014 ' + r[1] + '</p>';
          }).join('');
        }
        function reveal(d) {
          var p = (d.h || '').split('.'), i;
          for (i = 0; i < WORDS.length; i++) {
            if (wh(p[0], WORDS[i]) === p[1]) {
              return WORDS[i];
            }
          }
          return '';
        }
        function adv(ph, rd, fn) {
          me.fs.runTransaction(me.db, function (tx) {
            return tx.get(me.rref).then(function (s) {
              var d = s.data();
              if (!d || d.phase !== ph || d.round !== rd) {
                return;
              }
              var p = fn(d);
              if (p) {
                tx.update(me.rref, p);
              }
            });
          }).catch(function (e) {
            status(me, fbErr(e), 1);
          });
        }
        function nextFn(d) {
          var n = d.round + 1;
          if (n >= d.total) {
            return { phase: 'over' };
          }
          return {
            phase: 'pick',
            round: n,
            drawer: d.ord[n],
            dn: nm(d.ord[n]),
            pickBy: Date.now() + 20000,
            h: '',
            len: 0,
            endsAt: 0,
            epoch: me.fs.increment(1)
          };
        }
        me.start = function () {
          var d = me.rd, a = act().slice(0, 8);
          if (!d || d.phase !== 'lobby') {
            return;
          }
          if (a.length < 2) {
            status(me, 'Need at least 2 players here to start.', 0);
            return;
          }
          adv('lobby', d.round, function () {
            return {
              phase: 'pick',
              round: 0,
              total: a.length,
              ord: a,
              drawer: a[0],
              dn: nm(a[0]),
              pickBy: Date.now() + 20000,
              h: '',
              len: 0,
              endsAt: 0,
              epoch: me.fs.increment(1)
            };
          });
        };
        me.again = function () {
          var d = me.rd;
          if (!d || d.phase !== 'over') {
            return;
          }
          adv('over', d.round, function (x) {
            return {
              phase: 'lobby',
              g: x.g + 1,
              round: 0,
              total: 0,
              ord: [],
              h: '',
              epoch: me.fs.increment(1)
            };
          });
        };
        me.pickWord = function (i) {
          var d = me.rd, w = me.opts && me.opts[i];
          if (!d || d.phase !== 'pick' || d.drawer !== me.uid || !w) {
            return;
          }
          var salt = Math.random().toString(36).slice(2, 8), h = salt + '.' + wh(salt, w);
          me.word = w;
          me.wordKey = d.g + ':' + d.round;
          adv('pick', d.round, function () {
            return {
              phase: 'draw',
              h: h,
              len: w.length,
              endsAt: Date.now() + 75000
            };
          });
        };
        function submitGuess(text) {
          var d = me.rd;
          if (!d || d.phase !== 'draw' || d.drawer === me.uid || me.done[d.g + ':' + d.round]) {
            return;
          }
          var t = String(text || '').toLowerCase().replace(/[^a-z]/g, '');
          if (!t) {
            return;
          }
          var p = (d.h || '').split('.'), ok = wh(p[0], t) === p[1], left = Math.max(0, d.endsAt - Date.now()), pts = ok ? Math.max(10, Math.min(100, Math.round(100 * left / 75000))) : 0;
          if (ok) {
            me.done[d.g + ':' + d.round] = 1;
          }
          me.fs.setDoc(me.fs.doc(me.fs.collection(me.rref, 'guesses')), {
            uid: me.uid,
            n: nm(me.uid),
            t: ok ? '' : String(text).slice(0, 30),
            ok: ok,
            g: d.g,
            r: d.round,
            d: d.drawer,
            pts: pts,
            ts: Date.now()
          }).catch(function (e) {
            status(me, fbErr(e), 1);
          });
        }
        function late(d, t) {
          return Date.now() > t + (me.uid === d.drawer || me.uid === d.owner ? 0 : 3000);
        }
        function allGuessed(d) {
          var a = act().filter(function (u) {
            return u !== d.drawer;
          });
          if (!a.length) {
            return false;
          }
          return a.every(function (u) {
            return me.gs.some(function (x) {
              return x.uid === u && x.ok && x.r === d.round;
            });
          });
        }
        function hud() {
          var d = me.rd;
          if (!d || d.mode !== 'guess' || !me.ready || me.err) {
            return;
          }
          var t, s;
          if (d.phase === 'lobby') {
            t = 'Lobby \xB7 ' + act().length + ' here';
          } else if (d.phase === 'pick') {
            t = 'Round ' + (d.round + 1) + '/' + d.total + ' \xB7 ' + (d.dn || '?') + ' is choosing';
          } else if (d.phase === 'draw') {
            s = Math.max(0, Math.ceil((d.endsAt - Date.now()) / 1000));
            t = 'Round ' + (d.round + 1) + '/' + d.total + ' \xB7 ' + (d.drawer === me.uid ? 'Draw: ' + (me.wordKey === d.g + ':' + d.round && me.word || '?') : new Array(d.len + 1).join('_ ').trim()) + ' \xB7 ' + s + 's';
          } else if (d.phase === 'reveal') {
            t = 'Round over';
          } else {
            t = 'Game over';
          }
          var el = sheet.querySelector('.dst');
          if (el) {
            el.textContent = t;
            el.style.color = '#8f8b80';
          }
        }
        function overlay(d) {
          var ov = sheet.querySelector('.gov'), h = '', isD = d.drawer === me.uid, k;
          if (d.phase === 'draw') {
            ov.className = 'gov';
            ov.innerHTML = '';
            return;
          }
          ov.className = 'gov m';
          if (d.phase === 'lobby') {
            h = '<h2>Guess game</h2><p>Friends join with this code. 2\u20138 players.</p><div class="big">' + esc(me.code) + '</div><p>Here now: ' + esc(act().map(nm).join(', ')) + '</p><button class="btn pri" data-act="ar" data-v="gstart">Start game</button>';
          } else if (d.phase === 'pick') {
            if (isD) {
              k = d.g + ':' + d.round;
              if (me.pkey !== k) {
                me.pkey = k;
                var pool = WORDS.slice(), o = [];
                while (o.length < 3) {
                  o.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
                }
                me.opts = o;
              }
              h = '<h2>Your turn to draw</h2><p>Pick a word</p>' + me.opts.map(function (w, i) {
                return '<button class="btn pri" data-act="ar" data-v="gpick:' + i + '">' + esc(w) + '</button>';
              }).join('');
            } else {
              h = '<h2>' + esc(d.dn || 'Someone') + ' is picking a word\u2026</h2>';
            }
          } else if (d.phase === 'reveal') {
            h = '<h2>The word was</h2><div class="big">' + esc(reveal(d) || '?') + '</div>' + board();
          } else {
            h = '<h2>Game over</h2>' + board() + '<button class="btn pri" data-act="ar" data-v="gagain">Play again</button>';
          }
          ov.innerHTML = '<div class="gm">' + h + '</div>';
        }
        function chat(d) {
          var el = sheet.querySelector('.gl');
          if (!el) {
            return;
          }
          var l = me.gs.filter(function (x) {
            return x.r === d.round;
          }).sort(function (a, b) {
            return a.ts - b.ts;
          }).slice(-4);
          el.innerHTML = l.map(function (x) {
            return x.ok ? '<div><b>' + esc(x.n) + '</b> guessed it! +' + x.pts + '</div>' : '<div><b>' + esc(x.n) + '</b>: ' + esc(x.t) + '</div>';
          }).join('');
        }
        function ui() {
          var d = me.rd;
          if (!d || d.mode !== 'guess' || !me.ready) {
            return;
          }
          var isD = d.drawer === me.uid && d.phase !== 'lobby' && d.phase !== 'over', cb = sheet.querySelector('.clrb'), gi, can, key;
          setRole(isD ? 'tools' : 'guess');
          if (cb) {
            cb.style.display = 'none';
          }
          if (me.cur && !canDraw()) {
            me.cur = null;
          }
          key = d.phase + ':' + d.g + ':' + d.round + ':' + (d.h || '') + ':' + (d.phase === 'lobby' || d.phase === 'reveal' || d.phase === 'over' ? act().map(nm).join(',') + JSON.stringify(scores()) : '');
          if (key !== me.okey) {
            me.okey = key;
            overlay(d);
          }
          gi = panel.querySelector('.gi');
          if (gi) {
            can = d.phase === 'draw' && !isD && !me.done[d.g + ':' + d.round];
            gi.disabled = !can;
            gi.placeholder = can ? 'Type your guess' : d.phase === 'draw' ? isD ? 'You are drawing' : 'You got it!' : 'Waiting\u2026';
          }
          chat(d);
          hud();
        }
        function tick() {
          var d = me.rd, now = Date.now();
          if (!d || d.mode !== 'guess' || !me.ready) {
            return;
          }
          if (now - me.advAt > 2000) {
            if (d.phase === 'pick' && late(d, d.pickBy)) {
              me.advAt = now;
              adv('pick', d.round, nextFn);
            } else if (d.phase === 'draw' && (late(d, d.endsAt) || allGuessed(d) && (me.uid === d.drawer || me.uid === d.owner))) {
              me.advAt = now;
              adv('draw', d.round, function () {
                return {
                  phase: 'reveal',
                  revealBy: Date.now() + 6000
                };
              });
            } else if (d.phase === 'reveal' && late(d, d.revealBy)) {
              me.advAt = now;
              adv('reveal', d.round, nextFn);
            }
          }
          hud();
        }
        fbInit().then(function (F) {
          if (G !== me) {
            return;
          }
          var fs = F.fs, rref = fs.doc(F.db, 'rooms', code);
          me.fs = fs;
          me.db = F.db;
          me.rref = rref;
          me.uid = F.uid;
          me.server = F.server;
          var serverLabel = sheet.querySelector('.server-meta');
          if (serverLabel) {
            serverLabel.textContent = serverMessage(F.server);
          }
          return fs.getDoc(rref).then(function (s) {
            if (s.exists()) {
              return;
            }
            if (mode === 'join') {
              throw { code: 'nf' };
            }
            var base = {
              code: code,
              pub: pub,
              owner: F.uid,
              epoch: 0,
              created: Date.now(),
              exp: new Date(Date.now() + 30 * 86400000)
            };
            if (mode === 'guess') {
              base.mode = 'guess';
              base.phase = 'lobby';
              base.g = 1;
              base.round = 0;
              base.total = 0;
            }
            return fs.setDoc(rref, base);
          }).then(function () {
            if (G !== me) {
              return;
            }
            var unS = null;
            function beat() {
              var n = ((profiles.filter(function (x) {
                return x.id === profile;
              })[0] || { n: 'Me' }).n || 'Me').slice(0, 14) + '#' + me.uid.slice(0, 2);
              me.pl[me.uid] = {
                n: n,
                seen: Date.now()
              };
              fs.setDoc(fs.doc(rref, 'players', me.uid), {
                n: n,
                seen: Date.now()
              }).catch(function (e) {
                status(me, fbErr(e), 1);
              });
            }
            function gsub(d) {
              if (!me.pu) {
                me.pu = fs.onSnapshot(fs.collection(rref, 'players'), function (qs) {
                  qs.forEach(function (x) {
                    var v = x.data();
                    if (v && typeof v.n === 'string' && x.id !== me.uid) {
                      me.pl[x.id] = {
                        n: String(v.n).slice(0, 20),
                        seen: +v.seen || 0
                      };
                    }
                  });
                  ui();
                }, function (e) {
                  status(me, fbErr(e), 1);
                });
                beat();
                me.hb = setInterval(beat, 10000);
                me.tk = setInterval(tick, 500);
              }
              if (me.gg !== d.g) {
                if (me.gu) {
                  me.gu();
                }
                me.gg = d.g;
                me.gs = [];
                me.done = {};
                me.gu = fs.onSnapshot(fs.query(fs.collection(rref, 'guesses'), fs.where('g', '==', d.g)), function (qs) {
                  var a = [], dn = {};
                  qs.forEach(function (x) {
                    var v = x.data();
                    if (v && typeof v.n === 'string') {
                      a.push({
                        uid: String(v.uid),
                        n: String(v.n).slice(0, 20),
                        t: String(v.t || '').slice(0, 30),
                        ok: v.ok === true,
                        g: v.g,
                        r: v.r,
                        d: String(v.d),
                        pts: Math.max(0, Math.min(100, +v.pts || 0)),
                        ts: +v.ts || 0
                      });
                      if (v.ok === true && v.uid === me.uid) {
                        dn[v.g + ':' + v.r] = 1;
                      }
                    }
                  });
                  me.gs = a;
                  for (var k in dn) {
                    me.done[k] = 1;
                  }
                  ui();
                }, function (e) {
                  status(me, fbErr(e), 1);
                });
              }
            }
            me.off.push(function () {
              if (me.unR) {
                me.unR();
              }
              if (unS) {
                unS();
              }
              if (me.pu) {
                me.pu();
              }
              if (me.gu) {
                me.gu();
              }
              clearInterval(me.hb);
              clearInterval(me.tk);
            });
            me.unR = fs.onSnapshot(rref, function (s) {
              var d = s.data();
              if (!d || typeof d.epoch !== 'number') {
                return;
              }
              me.rd = d;
              if (d.epoch !== me.epoch) {
                me.epoch = d.epoch;
                me.st = [];
                me.mine = {};
                redraw(me);
                if (unS) {
                  unS();
                }
                unS = fs.onSnapshot(fs.query(fs.collection(rref, 'strokes'), fs.where('e', '==', d.epoch)), function (qs) {
                  var add = [];
                  qs.docChanges().forEach(function (ch) {
                    if (ch.type === 'added' && !me.mine[ch.doc.id]) {
                      var c = clean(ch.doc.data());
                      if (c) {
                        add.push(c);
                      }
                    }
                  });
                  add.sort(function (a, b) {
                    return a.ts - b.ts;
                  });
                  add.forEach(function (c) {
                    me.st.push(c);
                    paintStroke(me, c);
                  });
                }, function (e) {
                  status(me, fbErr(e), 1);
                });
              }
              if (d.mode === 'guess') {
                gsub(d);
                ui();
              }
            }, function (e) {
              status(me, fbErr(e), 1);
            });
            me.ready = true;
            status(me, pub ? 'Live \xB7 everyone can draw here' : mode === 'guess' ? 'Connected' : 'Live \xB7 share the code so others can join');
            if (!pub) {
              A.d.rooms = [code].concat(A.d.rooms.filter(function (c) {
                return c !== code;
              })).slice(0, 6);
              save('arc', A.d);
            }
          });
        }).catch(function (e) {
          status(me, fbErr(e), 1);
        });
      }
      function orbitToast() {
        try {
          var old = document.getElementById('orbit-video-toast');
          if (old && old.parentNode) {
            old.parentNode.removeChild(old);
          }
          var h = document.createElement('div');
          h.id = 'orbit-video-toast';
          var r = h.attachShadow ? h.attachShadow({ mode: 'open' }) : h;
          r.innerHTML = '<style>.t{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 24px);transform:translateX(-50%);z-index:2147483647;max-width:88vw;padding:11px 16px;border-radius:8px;background:#151a20;color:#edf1f3;border:1px solid #303943;font:14px/1.3 sans-serif;box-shadow:0 8px 28px rgba(0,0,0,.45);opacity:0;transition:opacity .2s;pointer-events:none}.t.on{opacity:1}.t b{color:#58d6c7}</style><div class="t">Nightstream closed. Press <b>Ctrl+P</b> to reopen.</div>';
          try {
            var cs = new CSSStyleSheet();
            cs.replaceSync(r.querySelector('style').textContent);
            r.adoptedStyleSheets = [cs];
          } catch (e) {
          }
          document.documentElement.appendChild(h);
          var t = r.querySelector('.t');
          setTimeout(function () {
            t.className = 't on';
          }, 20);
          setTimeout(function () {
            t.className = 't';
          }, 3200);
          setTimeout(function () {
            if (h.parentNode) {
              h.parentNode.removeChild(h);
            }
          }, 3600);
        } catch (e) {
        }
      }
      function orbitArm() {
        try {
          if (window.__orbitKey) {
            return;
          }
          window.__orbitKey = function (e) {
            if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === 'p' || e.key === 'P') && !document.getElementById('orbit-video-host') && window.__orbitMain) {
              e.preventDefault();
              e.stopPropagation();
              window.__orbitMain();
            }
          };
          document.addEventListener('keydown', window.__orbitKey, true);
        } catch (e) {
        }
      }
      ICON.shorts = ic('<rect x="7" y="2" width="10" height="20" rx="3"/><path d="M11 9l3 3-3 3z"/>');
      ICON.up = ic('<path d="M6 15l6-6 6 6"/>');
      ICON.down = ic('<path d="M6 9l6 6 6-6"/>');
      ACSS += '.sheet{display:none}.sov{position:absolute;top:0;left:0;right:0;bottom:0;z-index:2;touch-action:none;-webkit-user-select:none;user-select:none}.shint{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);z-index:3;padding:7px 13px;border-radius:999px;background:rgba(10,12,18,.78);font-size:12.5px;pointer-events:none;white-space:nowrap;display:none}@keyframes shn{from{transform:translate(-50%,60px);opacity:.3}to{transform:translate(-50%,0);opacity:1}}@keyframes shp{from{transform:translate(-50%,-60px);opacity:.3}to{transform:translate(-50%,0);opacity:1}}.sbox.n{animation:shn .25s ease-out}.sbox.p{animation:shp .25s ease-out}.sstage{overflow:hidden;position:relative;flex:1;min-height:0;background:#000}.sbox{position:absolute;top:0;bottom:0;left:50%;transform:translateX(-50%);aspect-ratio:9/16;max-width:100%;background:#000}.sbox iframe{position:absolute;top:0;left:0;width:100%;height:100%;border:0}.sinfo{padding:10px 14px calc(env(safe-area-inset-bottom,0px) + 12px)}.sinfo h3{margin:0 0 2px;font-size:14.5px;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.sinfo p{margin:0 0 10px;font-size:12.5px;color:#8f8b80}.srow{display:flex;gap:8px;flex-wrap:wrap}.srow .btn{margin:0}';
      var SH = {
        on: false,
        items: [],
        i: 0,
        token: '',
        loading: false,
        err: null,
        topic: load('stopic', ''),
        sound: 0,
        dir: '',
        yp: null,
        id: 0,
        mk: 0,
        pend: 0,
        tries: 0,
        key: null,
        ts: null
      };
      function shortsHtml() {
        var T = [
          'Trending',
          'Music',
          'Gaming',
          'Comedy',
          'Sports',
          'Science',
          'Food',
          'Animals',
          'Art',
          'Travel',
          'Cars',
          'Fitness'
        ];
        return '<div class="ahero"><p class="note" style="padding:0;color:#7be0c3">SHORTS</p><h2>Quick videos</h2><p>Swipe through short vertical videos. Pick a topic or just start.</p><button class="btn pri" data-act="sh" data-v="open">Watch Shorts</button></div><div class="ttl">Topics</div><div class="chips">' + T.map(function (t) {
          var on = (SH.topic || 'Trending') === t;
          return '<button class="chip' + (on ? ' on' : '') + '" data-act="sh" data-v="topic:' + t + '">' + t + '</button>';
        }).join('') + '</div><div class="note" style="padding:8px 14px">Each new batch uses about 100 YouTube API quota units.</div>';
      }
      function secs(d) {
        var p = String(d || '').split(':'), n = 0, i;
        if (!d) {
          return 0;
        }
        for (i = 0; i < p.length; i++) {
          n = n * 60 + (+p[i] || 0);
        }
        return n;
      }
      function shortsStopPlayer() {
        SH.mk++;
        if (SH.yp && SH.yp.destroy) {
          try {
            SH.yp.destroy();
          } catch (e) {
          }
        }
        SH.yp = null;
      }
      function shortsStop() {
        if (!SH.on) {
          return;
        }
        SH.on = false;
        shortsStopPlayer();
        if (SH.key) {
          document.removeEventListener('keydown', SH.key, true);
          SH.key = null;
        }
        if (SH.ts) {
          sheet.removeEventListener('touchstart', SH.ts);
          sheet.removeEventListener('touchend', SH.te);
          SH.ts = null;
        }
      }
      function shortsClose() {
        shortsStop();
        sheet.innerHTML = '';
        sheet.style.display = 'none';
        paint();
      }
      function shortsHint() {
        var h = sheet.querySelector('.shint');
        if (h) {
          h.style.display = SH.sound ? 'none' : 'block';
        }
      }
      function shortsTap() {
        var p = SH.yp;
        if (!p || !p.getPlayerState) {
          return;
        }
        try {
          if (p.isMuted()) {
            p.unMute();
            SH.sound = 1;
            shortsHint();
            if (p.getPlayerState() !== 1) {
              p.playVideo();
            }
          } else if (p.getPlayerState() === 1) {
            p.pauseVideo();
          } else {
            p.playVideo();
          }
        } catch (e) {
        }
      }
      function shortsInput(ov) {
        var y0 = 0, x0 = 0, t0 = 0, dn = false, wt = 0;
        if (!ov) {
          return;
        }
        ov.addEventListener('pointerdown', function (e) {
          dn = true;
          y0 = e.clientY;
          x0 = e.clientX;
          t0 = Date.now();
        });
        ov.addEventListener('pointerup', function (e) {
          if (!dn) {
            return;
          }
          dn = false;
          var dy = e.clientY - y0, dx = e.clientX - x0;
          if (Math.abs(dy) > 45 && Math.abs(dy) > Math.abs(dx)) {
            shortsGo(dy < 0 ? 1 : -1);
          } else if (Math.abs(dx) < 14 && Math.abs(dy) < 14 && Date.now() - t0 < 600) {
            shortsTap();
          }
        });
        ov.addEventListener('pointercancel', function () {
          dn = false;
        });
        ov.addEventListener('wheel', function (e) {
          var n = Date.now();
          if (n - wt < 500 || Math.abs(e.deltaY) < 20) {
            return;
          }
          wt = n;
          e.preventDefault();
          shortsGo(e.deltaY > 0 ? 1 : -1);
        }, { passive: false });
      }
      function shortsMount(v) {
        var box = sheet.querySelector('.sbox');
        if (!box) {
          return;
        }
        var f = document.createElement('iframe'), o = /^https?:/.test(location.protocol) ? '&origin=' + encodeURIComponent(location.origin) : '', k = ++SH.mk;
        f.src = 'https://www.youtube.com/embed/' + encodeURIComponent(v.id) + '?autoplay=1&mute=' + (SH.sound ? 0 : 1) + '&controls=0&playsinline=1&rel=0&modestbranding=1&enablejsapi=1' + o;
        f.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen');
        f.setAttribute('title', v.t);
        box.appendChild(f);
        withYT(function (YT) {
          if (!SH.on || SH.mk !== k) {
            return;
          }
          try {
            SH.yp = new YT.Player(f, {
              events: {
                onReady: function (e) {
                  if (!SH.on || SH.mk !== k) {
                    return;
                  }
                  try {
                    if (SH.sound) {
                      e.target.unMute();
                    } else {
                      e.target.mute();
                    }
                    e.target.playVideo();
                  } catch (x) {
                  }
                  shortsHint();
                  setTimeout(function () {
                    if (!SH.on || SH.mk !== k || !SH.yp || !SH.yp.getPlayerState) {
                      return;
                    }
                    var st = SH.yp.getPlayerState();
                    if (st !== 1 && st !== 3) {
                      try {
                        SH.yp.mute();
                        SH.sound = 0;
                        SH.yp.playVideo();
                        shortsHint();
                      } catch (x) {
                      }
                    }
                  }, 1800);
                },
                onStateChange: function (e) {
                  if (e.data === 0 && SH.on && SH.mk === k) {
                    shortsGo(1);
                  }
                },
                onError: function () {
                  if (SH.on && SH.mk === k) {
                    shortsGo(1);
                  }
                }
              }
            });
          } catch (x) {
          }
        });
      }
      function shortsRender() {
        if (!SH.on) {
          return;
        }
        shortsStopPlayer();
        var bar = '<div class="sbar" style="display:flex;justify-content:space-between;align-items:center"><button class="btn" data-act="sh" data-v="close" style="margin:0">' + ICON.back + 'Back</button><span class="note" style="padding:0">' + esc(SH.topic || 'Trending') + '</span></div>', v = SH.items[SH.i];
        if (!v) {
          sheet.innerHTML = bar + '<div class="sbody">' + (SH.err ? '<div class="err">' + esc(SH.err) + '<div style="margin-top:12px"><button class="btn pri" data-act="sh" data-v="retry">Try again</button></div></div>' : SH.loading ? '<div class="spin"></div>' : '<div class="empty">No Shorts found. Try another topic.</div>') + '</div>';
          return;
        }
        var on = isLater(v.id);
        addHistory(v);
        sheet.innerHTML = bar + '<div class="sstage"><div class="sbox ' + (SH.dir || '') + '"></div><div class="sov"></div><div class="shint">Tap for sound \xB7 swipe up for next</div></div><div class="sinfo"><h3>' + esc(v.t) + '</h3><p>' + esc(v.c) + '</p><div class="srow"><button class="btn' + (on ? ' on' : '') + '" data-act="later" data-v="' + esc(v.id) + '" aria-label="Watch Later">' + ICON.bm + '</button><button class="btn" data-act="share" data-v="' + esc(v.id) + '" aria-label="Share">' + ICON.share + '</button></div></div>';
        SH.dir = '';
        shortsMount(v);
        shortsInput(sheet.querySelector('.sov'));
        shortsHint();
      }
      function shortsFetch(more) {
        var id = ++SH.id;
        SH.loading = true;
        SH.err = null;
        if (!more) {
          SH.items = [];
          SH.i = 0;
          SH.token = '';
          SH.tries = 0;
          shortsRender();
        }
        api('search', {
          part: 'snippet',
          type: 'video',
          q: '#shorts' + (SH.topic ? ' ' + SH.topic : ''),
          videoDuration: 'short',
          videoEmbeddable: 'true',
          safeSearch: 'moderate',
          regionCode: REGION,
          maxResults: 25,
          pageToken: more ? SH.token : ''
        }).then(function (j) {
          SH.token = j.nextPageToken || '';
          var ids = (j.items || []).map(function (x) {
            return x.id && x.id.videoId;
          }).filter(Boolean);
          return ids.length ? details(ids) : [];
        }).then(function (items) {
          if (id !== SH.id) {
            return;
          }
          var seen = {}, n = secs(0), before = SH.items.length;
          SH.items.forEach(function (v) {
            seen[v.id] = 1;
          });
          items.forEach(function (v) {
            var s = secs(v.d);
            if (s > 0 && s <= 180 && v.emb !== false && !seen[v.id]) {
              seen[v.id] = 1;
              SH.items.push(reg(v));
            }
          });
          SH.loading = false;
          if (SH.items.length === before && SH.token && SH.tries++ < 3) {
            shortsFetch(true);
            return;
          }
          if (SH.pend && SH.items.length > SH.i + 1) {
            SH.pend = 0;
            SH.i++;
            shortsRender();
          } else if (!SH.items.length || !more) {
            shortsRender();
          } else {
            SH.pend = 0;
          }
        }).catch(function (e) {
          if (id !== SH.id) {
            return;
          }
          SH.loading = false;
          SH.err = errText(e);
          if (!SH.items.length || SH.pend) {
            SH.pend = 0;
            shortsRender();
          }
        });
      }
      function shortsGo(d) {
        if (!SH.on) {
          return;
        }
        var n = SH.i + d;
        if (n < 0) {
          return;
        }
        if (n >= SH.items.length - 4 && SH.token && !SH.loading) {
          shortsFetch(true);
        }
        if (n >= SH.items.length) {
          SH.pend = 1;
          return;
        }
        SH.dir = d > 0 ? 'n' : 'p';
        SH.i = n;
        shortsRender();
      }
      function openShorts() {
        if (SH.on) {
          return;
        }
        SH.on = true;
        sheet.style.display = 'flex';
        SH.key = function (e) {
          if (e.key === 'ArrowDown' || e.key === 'j') {
            e.preventDefault();
            shortsGo(1);
          } else if (e.key === 'ArrowUp' || e.key === 'k') {
            e.preventDefault();
            shortsGo(-1);
          }
        };
        document.addEventListener('keydown', SH.key, true);
        if (SH.items.length) {
          shortsRender();
        } else {
          shortsFetch(false);
        }
      }
      function shortsAct(v) {
        var p = v.split(':'), a = p[0];
        if (a === 'open') {
          openShorts();
        } else if (a === 'topic') {
          SH.topic = p[1] === 'Trending' ? '' : p[1];
          save('stopic', SH.topic);
          SH.items = [];
          SH.id++;
          openShorts();
        } else if (a === 'close') {
          shortsClose();
        } else if (a === 'next') {
          shortsGo(1);
        } else if (a === 'prev') {
          shortsGo(-1);
        } else if (a === 'retry') {
          shortsFetch(SH.items.length > 0);
        }
      }
      var host = document.createElement('div');
      host.id = HOST_ID;
      var root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
      root.innerHTML = '<style>' + CSS + ACSS + '</style>' + '<div class="app">' + '<header class="top"><div class="row"><div class="logo">' + LOGO + '<span class="w">Nightstream</span></div><div class="head-actions"><button class="x" data-act="view" data-v="settings" aria-label="Settings">' + ICON.settings + '</button><button class="x" data-act="close" aria-label="Close">' + ICON.x + '</button></div></div>' + '<form class="sf" action="#">' + ICON.search + '<input type="search" name="q" placeholder="Search videos" autocomplete="off" autocorrect="off" autocapitalize="off" enterkeyhint="search"></form></header>' + '<main class="main"></main>' + '<nav class="nav">' + '<button data-act="view" data-v="explore">' + ICON.explore + 'Explore</button>' + '<button data-act="view" data-v="results">' + ICON.search + 'Search</button>' + '<button data-act="view" data-v="library">' + ICON.lib + 'Library</button><button data-act="view" data-v="shorts">' + ICON.shorts + 'Shorts</button><button data-act="view" data-v="arcade">' + ICON.pad + 'Arcade</button></nav>' + '<div class="sheet"></div></div>';
      try {
        var cs = new CSSStyleSheet();
        cs.replaceSync(CSS + ACSS);
        root.adoptedStyleSheets = [cs];
      } catch (e) {
      }
      var main = root.querySelector('.main');
      var sheet = root.querySelector('.sheet');
      var input = root.querySelector('input');
      var navBtns = root.querySelectorAll('.nav button');
      input.value = S.q;
      function card(v, ctx) {
        var meta = [
          v.c,
          fmtViews(v.v),
          ago(v.p)
        ].filter(Boolean).join(' \xB7 ');
        var badge = v.live ? '<span class="dur live">LIVE</span>' : v.d ? '<span class="dur">' + esc(v.d) + '</span>' : '';
        var nb = '';
        return '<article class="card" data-act="play" data-v="' + esc(v.id) + '"><div class="th"><img loading="lazy" alt="" src="' + esc(v.img) + '">' + badge + nb + '<button class="lb' + (isLater(v.id) ? ' on' : '') + '" data-act="later" data-v="' + esc(v.id) + '" aria-label="Watch Later">' + ICON.bm + '</button>' + (ctx === 'history' ? '<button class="rm" data-act="rm" data-v="' + esc(v.id) + '" aria-label="Remove">' + ICON.x + '</button>' : '') + '</div><h3>' + esc(v.t) + '</h3><p>' + esc(meta) + '</p></article>';
      }
      function listHtml(l, kind, emptyMsg) {
        var h = '';
        if (l.items.length) {
          h += '<div class="grid">' + l.items.map(function (v) {
            return card(v, '');
          }).join('') + '</div>';
        }
        if (l.loading) {
          h += '<div class="spin"></div>';
        }
        if (l.error) {
          h += '<div class="err">' + esc(l.error) + '<div style="margin-top:12px"><button class="btn pri" data-act="retry" data-v="' + kind + '">Try again</button></div></div>';
        } else if (!l.loading && l.loaded && !l.items.length) {
          h += '<div class="empty">' + emptyMsg + '</div>';
        } else if (!l.loading && l.token) {
          h += '<div class="more"><button class="btn" data-act="more" data-v="' + kind + '">Load more</button></div>';
        }
        return h;
      }
      function recentChips() {
        if (!S.recent.length) {
          return '';
        }
        return '<div class="chips">' + S.recent.map(function (q) {
          return '<button class="chip" data-act="rs" data-v="' + esc(q) + '">' + esc(q) + '</button>';
        }).join('') + '</div>';
      }
      function viewHtml() {
        if (S.view === 'settings') {
          return settingsHtml();
        }
        if (S.view === 'arcade') {
          return arcadeHtml();
        }
        if (S.view === 'shorts') {
          return shortsHtml();
        }
        if (S.view === 'explore') {
          return '<div class="chips">' + CATS.map(function (c) {
            return '<button class="chip' + (S.cat === c[0] ? ' on' : '') + '" data-act="cat" data-v="' + c[0] + '">' + esc(c[1]) + '</button>';
          }).join('') + '</div>' + listHtml(L.explore, 'explore', 'Nothing is trending here right now.');
        }
        if (S.view === 'results') {
          if (!S.q) {
            return '<div class="hint">Search any video on YouTube.</div>' + recentChips();
          }
          return '<div class="ttl">\u201C' + esc(S.q) + '\u201D</div>' + listHtml(L.results, 'results', 'No embeddable videos found. Try different words.');
        }
        var list = S.lib === 'later' ? S.later : S.history;
        var h = '<div class="chips">' + profiles.map(function (x) {
          return '<button class="chip' + (x.id === profile ? ' on' : '') + '" data-act="prof" data-v="' + esc(x.id) + '">' + esc(x.n) + '</button>';
        }).join('') + '<button class="chip" data-act="newprof">+ Profile</button></div>' + '<div class="note">Saved on this device for ' + esc(location.hostname || 'this page') + '. Use Back up to move it elsewhere.</div>' + '<div class="chips"><button class="chip' + (S.lib === 'later' ? ' on' : '') + '" data-act="lib" data-v="later">Watch Later \xB7 ' + S.later.length + '</button>' + '<button class="chip' + (S.lib === 'history' ? ' on' : '') + '" data-act="lib" data-v="history">History \xB7 ' + S.history.length + '</button></div>';
        if (S.lib === 'history' && list.length) {
          h += '<div class="bar"><span></span><button class="clr" data-act="clear">Clear history</button></div>';
        }
        var backup = '<div class="more"><button class="btn" data-act="exp">Back up</button><button class="btn" data-act="imp">Restore</button></div>';
        if (!list.length) {
          return h + '<div class="empty">' + (S.lib === 'later' ? 'Nothing saved yet. Tap the bookmark on any video.' : 'Videos you watch will show up here.') + '</div>' + backup;
        }
        return h + '<div class="grid">' + list.map(function (v) {
          return card(v, S.lib);
        }).join('') + '</div>' + backup;
      }
      function paint() {
        for (var i = 0; i < navBtns.length; i++) {
          var viewName = navBtns[i].getAttribute('data-v');
          var active = viewName === S.view;
          navBtns[i].className = active ? 'on' : '';
          navBtns[i].setAttribute('aria-current', active ? 'page' : 'false');
        }
        var c = main.querySelector('.chips');
        var sl = c ? c.scrollLeft : 0;
        main.innerHTML = viewHtml();
        c = main.querySelector('.chips');
        if (c && sl) {
          c.scrollLeft = sl;
        }
      }
      function setView(v) {
        if (QUICK && v !== 'arcade') {
          quickStop();
        }
        S.view = v;
        save('view', v);
        main.scrollTop = 0;
        if (v === 'explore' && !L.explore.loaded && !L.explore.loading) {
          loadList('explore', false);
        } else if (v === 'results' && S.q && !L.results.loaded && !L.results.loading) {
          loadList('results', false);
        } else {
          paint();
        }
      }
      function doSearch(q) {
        q = (q || '').replace(/^\s+|\s+$/g, '');
        if (!q) {
          return;
        }
        S.q = q;
        save('q', q);
        S.recent = [q].concat(S.recent.filter(function (x) {
          return x !== q;
        })).slice(0, 8);
        save('recent', S.recent);
        input.value = q;
        S.view = 'results';
        save('view', 'results');
        main.scrollTop = 0;
        loadList('results', false);
      }
      function slim(v) {
        var o = {};
        for (var k in v) {
          if (k !== 'ts') {
            o[k] = v[k];
          }
        }
        o.ts = Date.now();
        return o;
      }
      function addHistory(v) {
        S.history = [slim(v)].concat(S.history.filter(function (x) {
          return x.id !== v.id;
        })).slice(0, 100);
        save('history', S.history);
      }
      function toggleLater(id) {
        var v = vids[id];
        if (!v) {
          return;
        }
        if (isLater(id)) {
          S.later = S.later.filter(function (x) {
            return x.id !== id;
          });
        } else {
          S.later = [slim(v)].concat(S.later).slice(0, 300);
        }
        save('later', S.later);
        var on = isLater(id);
        var btns = root.querySelectorAll('[data-act="later"]');
        for (var i = 0; i < btns.length; i++) {
          if (btns[i].getAttribute('data-v') !== id) {
            continue;
          }
          if (on) {
            btns[i].classList.add('on');
          } else {
            btns[i].classList.remove('on');
          }
          var lab = btns[i].querySelector('.lab');
          if (lab) {
            lab.textContent = on ? 'Saved' : 'Watch Later';
          }
        }
        if (S.view === 'library') {
          paint();
        }
      }
      function withYT(cb) {
        if (window.YT && window.YT.Player) {
          cb(window.YT);
          return;
        }
        if (ytWait) {
          ytWait.push(cb);
          return;
        }
        ytWait = [cb];
        var prev = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = function () {
          if (typeof prev === 'function') {
            try {
              prev();
            } catch (e) {
            }
          }
          var q = ytWait || [];
          ytWait = null;
          q.forEach(function (f) {
            f(window.YT);
          });
        };
        var s = document.createElement('script');
        s.src = 'https://www.youtube.com/iframe_api';
        s.onerror = function () {
          ytWait = null;
        };
        (document.head || document.documentElement).appendChild(s);
      }
      function playerUrl(videoId) {
        var id = encodeURIComponent(videoId);
        if (PLAYER_PREF === 'youtube-nocookie') {
          return 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&playsinline=1&rel=0';
        }
        if (PLAYER_PREF === 'piped') {
          return 'https://piped.video/embed/' + id;
        }
        if (PLAYER_PREF === 'invidious') {
          return 'https://yewtu.be/embed/' + id;
        }
        return 'https://www.youtube.com/embed/' + id + '?autoplay=1&playsinline=1&rel=0';
      }
      function mountPlayer(stage, v) {
        var f = document.createElement('iframe');
        f.src = playerUrl(v.id);
        f.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen');
        f.setAttribute('allowfullscreen', '');
        f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
        f.setAttribute('title', v.t);
        stage.appendChild(f);
      }
      function openPlayer(id) {
        var v = vids[id];
        if (!v) {
          return;
        }
        if (v.emb === false) {
          window.open(watchUrl(id), '_blank', 'noopener,noreferrer');
          return;
        }
        S.playing = v;
        addHistory(v);
        var meta = [
          v.c,
          fmtViews(v.v),
          ago(v.p)
        ].filter(Boolean).join(' \xB7 ');
        var on = isLater(id), selected = PLAYER_OPTIONS.filter(function (option) { return option.id === PLAYER_PREF; })[0];
        sheet.innerHTML = '<div class="sbar"><button class="btn" data-act="pback" style="margin:0">' + ICON.back + 'Back</button></div>' + '<div class="sbody"><div class="wrap"><div class="stage"></div><div class="info"><details class="player-picker"><summary>Player showing an error? Change player \u00b7 ' + esc(selected ? selected.title : 'YouTube') + '</summary><div class="setting-options">' + playerOptionButtons() + '</div></details><h2>' + esc(v.t) + '</h2><div class="by">' + esc(meta) + '</div>' + '<button class="btn' + (on ? ' on' : '') + '" data-act="later" data-v="' + esc(id) + '">' + ICON.bm + '<span class="lab">' + (on ? 'Saved' : 'Watch Later') + '</span></button>' + '<button class="btn" data-act="share" data-v="' + esc(id) + '">' + ICON.share + 'Share</button>' + '<a class="btn" target="_blank" rel="noopener" href="' + esc(watchUrl(id)) + '">' + ICON.ext + 'YouTube</a>' + (v.desc ? '<div class="desc">' + esc(v.desc) + '</div>' : '') + '</div></div></div>';
        sheet.style.display = 'flex';
        var stage = sheet.querySelector('.stage');
        mountPlayer(stage, v);
      }
      function closePlayer() {
        if (player && player.destroy) {
          try {
            player.destroy();
          } catch (e) {
          }
        }
        player = null;
        S.playing = null;
        sheet.innerHTML = '';
        sheet.style.display = 'none';
        paint();
      }
      function share(id) {
        var v = vids[id], url = watchUrl(id);
        if (navigator.share) {
          navigator.share({
            title: v ? v.t : 'Video',
            url: url
          }).catch(function () {
          });
        } else if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(function () {
            window.alert('Link copied');
          }, function () {
            window.prompt('Copy link', url);
          });
        } else {
          window.prompt('Copy link', url);
        }
      }
      var actions = {
        ar: function (v) {
          arcadeAct(v);
        },
        on: function (v) {
          onlineAct(v);
        },
        q: function (v) {
          quickAct(v);
        },
        player: function (v) {
          choosePlayer(v);
        },
        server: function (v) {
          chooseServer(v);
        },
        'server-save': function () {
          saveServerChoice();
        },
        'server-test': function () {
          checkServer();
        },
        sh: function (v) {
          shortsAct(v);
        },
        close: function () {
          close();
          orbitToast();
        },
        view: function (v) {
          setView(v);
          if (v === 'results') {
            input.focus();
          }
          if (v === 'shorts') {
            openShorts();
          }
        },
        cat: function (v) {
          S.cat = v;
          save('cat', v);
          L.explore.id++;
          L.explore.loading = false;
          loadList('explore', false);
        },
        rs: function (v) {
          doSearch(v);
        },
        lib: function (v) {
          S.lib = v;
          save('lib', v);
          paint();
        },
        play: function (v) {
          openPlayer(v);
        },
        later: function (v) {
          toggleLater(v);
        },
        rm: function (v) {
          S.history = S.history.filter(function (x) {
            return x.id !== v;
          });
          save('history', S.history);
          paint();
        },
        clear: function () {
          if (window.confirm('Clear watch history?')) {
            S.history = [];
            save('history', []);
            paint();
          }
        },
        more: function (v) {
          loadList(v, true);
        },
        retry: function (v) {
          loadList(v, L[v].items.length > 0);
        },
        pback: function () {
          closePlayer();
        },
        share: function (v) {
          share(v);
        },
        prof: function (v) {
          switchProfile(v);
        },
        newprof: function () {
          newProfile();
        },
        exp: function () {
          exportData();
        },
        imp: function () {
          importData();
        }
      };
      root.addEventListener('click', function (e) {
        var t = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
        if (!t || !root.contains(t)) {
          return;
        }
        e.stopPropagation();
        var actionName = t.getAttribute('data-act');
        var fn = actions[actionName];
        if (fn) {
          fn(t.getAttribute('data-v'));
        }
      });
      root.querySelector('form').addEventListener('submit', function (e) {
        e.preventDefault();
        input.blur();
        doSearch(input.value);
      });
      function onKey(e) {
        if (G && G.kind === 'snake' && G.rd && G.rd.status === 'playing' && !(e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) {
          var onlineSnakeKeys = { ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' };
          if (onlineSnakeKeys[e.key]) {
            e.preventDefault();
            onlineSnakeTurn(onlineSnakeKeys[e.key]);
            return;
          }
        }
        if (QUICK && QUICK.running && QUICK.id === 'snake' && !(e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) {
          var snakeKeys = { ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' };
          if (snakeKeys[e.key]) {
            e.preventDefault();
            quickSnakeTurn(snakeKeys[e.key]);
            return;
          }
        }
        if (QUICK && QUICK.running && QUICK.id === 'astro' && (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A' || e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D')) {
          e.preventDefault();
          quickMove(e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A' ? -1 : 1);
          return;
        }
        if (QUICK && QUICK.running && QUICK.id === 'words' && e.key === 'Enter') {
          e.preventDefault();
          quickSubmit();
          return;
        }
        if (e.key !== 'Escape') {
          return;
        }
        if (SH.on) {
          shortsClose();
        } else if (QUICK) {
          quickAct('back');
        } else if (G) {
          arcadeAct('back');
        } else if (S.playing) {
          closePlayer();
        } else {
          close();
        }
      }
      document.addEventListener('keydown', onKey, true);
      var de = document.documentElement, bd = document.body;
      var prevOv = [
        de.style.overflow,
        bd ? bd.style.overflow : ''
      ];
      de.style.overflow = 'hidden';
      if (bd) {
        bd.style.overflow = 'hidden';
      }
      function close() {
        try {
          quickStop();
          gameStop();
        } catch (e) {
        }
        orbitArm();
        if (player && player.destroy) {
          try {
            player.destroy();
          } catch (e) {
          }
        }
        document.removeEventListener('keydown', onKey, true);
        de.style.overflow = prevOv[0];
        if (bd) {
          bd.style.overflow = prevOv[1];
        }
        if (host.parentNode) {
          host.parentNode.removeChild(host);
        }
      }
      host.__orbitClose = close;
      de.appendChild(host);
      function reloadState() {
        profiles = load('profiles', [{
            id: '',
            n: 'Me'
          }]);
        profile = load('profile', '');
        if (!profiles.some(function (x) {
            return x.id === profile;
          })) {
          profile = '';
        }
        S.history = load('history', []);
        S.later = load('later', []);
        S.recent = load('recent', []);
        A.d = loadArc();
        S.history.concat(S.later).forEach(reg);
      }
      function switchProfile(id) {
        profile = id;
        save('profile', id);
        S.history = load('history', []);
        S.later = load('later', []);
        S.recent = load('recent', []);
        A.d = loadArc();
        S.history.concat(S.later).forEach(reg);
        paint();
      }
      function newProfile() {
        var n = window.prompt('Name for the new profile');
        n = (n || '').replace(/^\s+|\s+$/g, '').slice(0, 20);
        if (!n) {
          return;
        }
        var id = 'p' + Date.now().toString(36);
        profiles = profiles.concat([{
            id: id,
            n: n
          }]);
        save('profiles', profiles);
        switchProfile(id);
      }
      function exportData() {
        var cur = profiles.filter(function (x) {
          return x.id === profile;
        })[0];
        var txt = JSON.stringify({
          orbit: 1,
          profile: cur ? cur.n : 'Me',
          later: S.later,
          history: S.history
        });
        if (navigator.share) {
          navigator.share({
            title: 'Nightstream backup',
            text: txt
          }).catch(function () {
          });
        } else if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () {
            window.alert('Backup copied. Paste it somewhere safe.');
          }, function () {
            window.prompt('Copy your backup', txt);
          });
        } else {
          window.prompt('Copy your backup', txt);
        }
      }
      function importData() {
        var txt = window.prompt('Paste your Nightstream backup');
        if (!txt) {
          return;
        }
        var d;
        try {
          d = JSON.parse(txt);
        } catch (e) {
          d = null;
        }
        if (!d || d.orbit !== 1 || !Array.isArray(d.later) || !Array.isArray(d.history)) {
          window.alert('That doesn\u2019t look like a Nightstream backup.');
          return;
        }
        var merge = function (cur, inc, cap) {
          var seen = {};
          cur.forEach(function (v) {
            seen[v.id] = 1;
          });
          var add = inc.filter(function (v) {
            return v && v.id && v.t && !seen[v.id];
          });
          return cur.concat(add).sort(function (a, b) {
            return (b.ts || 0) - (a.ts || 0);
          }).slice(0, cap);
        };
        S.later = merge(S.later, d.later, 300);
        S.history = merge(S.history, d.history, 100);
        save('later', S.later);
        save('history', S.history);
        S.history.concat(S.later).forEach(reg);
        paint();
        window.alert('Restored ' + d.later.length + ' saved and ' + d.history.length + ' history items.');
      }
      function restoreFromIdb() {
        idb(function (db) {
          if (!db) {
            idbLoaded = true;
            return;
          }
          var g;
          try {
            g = db.transaction('kv', 'readonly').objectStore('kv').get('snap');
          } catch (e) {
            idbLoaded = true;
            db.close();
            return;
          }
          g.onerror = function () {
            idbLoaded = true;
            db.close();
          };
          g.onsuccess = function () {
            var d = g.result || {}, changed = false;
            Object.keys(d).forEach(function (f) {
              if (f in snap) {
                return;
              }
              var have;
              try {
                have = window.localStorage.getItem('orbitvideo:' + f) !== null;
              } catch (e) {
                have = f in mem;
              }
              if (!have) {
                mem[f] = d[f];
                snap[f] = d[f];
                changed = true;
                try {
                  window.localStorage.setItem('orbitvideo:' + f, JSON.stringify(d[f]));
                } catch (e) {
                }
              }
            });
            try {
              for (var i = 0; i < window.localStorage.length; i++) {
                var key = window.localStorage.key(i);
                if (key.indexOf('orbitvideo:') === 0 && !(key.slice(11) in snap)) {
                  snap[key.slice(11)] = JSON.parse(window.localStorage.getItem(key));
                }
              }
            } catch (e) {
            }
            db.close();
            idbLoaded = true;
            idbPut();
            if (changed) {
              reloadState();
              paint();
            }
          };
        });
      }
      S.history.concat(S.later).forEach(reg);
      restoreFromIdb();
      if (S.view === 'results' && !S.q) {
        S.view = 'explore';
      }
      if (S.view === 'explore') {
        loadList('explore', false);
      } else if (S.view === 'results') {
        loadList('results', false);
      } else {
        paint();
      }
    }());
  } catch (e) {
    window.alert('Nightstream error: ' + (e && e.message ? e.message : e));
  }
})();
