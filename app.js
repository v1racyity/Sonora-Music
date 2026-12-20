const audio = document.querySelector('#audio');
const playButton = document.querySelector('#playButton');
const progress = document.querySelector('#progress');
const currentTimeEl = document.querySelector('#currentTime');
const durationEl = document.querySelector('#duration');
const queue = [];
let currentIndex = -1;
let shuffle = false;
let repeat = false;
const liked = new Set();

const views = {
  home: document.querySelector('#homeView'),
  search: document.querySelector('#searchView'),
  collection: document.querySelector('#collectionView'),
  liked: document.querySelector('#likedView'),
  playlists: document.querySelector('#playlistsView'),
  artists: document.querySelector('#artistsView'),
  admin: document.querySelector('#adminView')
};

function showView(name) {
  Object.entries(views).forEach(([key, view]) => view.classList.toggle('active-view', key === name));
  document.querySelectorAll('.nav-link').forEach(button => button.classList.toggle('active', button.dataset.view === name));
  if (name === 'search') document.querySelector('#largeSearchInput')?.focus();
}
document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => showView(button.dataset.view)));
document.querySelector('#profileButton').addEventListener('click', () => showView('collection'));

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60).toString().padStart(2, '0');
  return mins + ':' + secs;
}
function updatePlayButton() {
  playButton.textContent = audio.paused ? '▶' : 'Ⅱ';
}
function updateTrack(track) {
  document.querySelector('#playerTitle').textContent = track.title;
  document.querySelector('#playerArtist').textContent = track.artist;
  document.querySelector('#playerArt').textContent = '♫';
  document.querySelector('#playerLike').classList.toggle('liked', liked.has(track.id));
  document.querySelector('#playerLike').textContent = liked.has(track.id) ? '♥' : '♡';
}
function playTrack(index) {
  if (!queue.length) return;
  currentIndex = (index + queue.length) % queue.length;
  const track = queue[currentIndex];
  if (!track.audio) {
    document.querySelector('#playerTitle').textContent = track.title;
    document.querySelector('#playerArtist').textContent = 'Аудиофайл пока не добавлен';
    return;
  }
  audio.src = track.audio;
  updateTrack(track);
  audio.play().then(updatePlayButton).catch(() => {
    document.querySelector('#playerArtist').textContent = 'Не удалось воспроизвести аудио';
    updatePlayButton();
  });
}
function nextTrack() {
  if (!queue.length) return;
  const next = shuffle ? Math.floor(Math.random() * queue.length) : currentIndex + 1;
  playTrack(next >= queue.length ? 0 : next);
}
playButton.addEventListener('click', () => {
  if (!audio.src) return;
  if (audio.paused) audio.play().catch(() => {}); else audio.pause();
  updatePlayButton();
});
document.querySelector('#nextButton').addEventListener('click', nextTrack);
document.querySelector('#prevButton').addEventListener('click', () => {
  if (audio.currentTime > 3) audio.currentTime = 0;
  else playTrack(currentIndex - 1 < 0 ? queue.length - 1 : currentIndex - 1);
});
document.querySelector('#shuffleButton').addEventListener('click', event => {
  shuffle = !shuffle;
  event.currentTarget.classList.toggle('selected', shuffle);
});
document.querySelector('#repeatButton').addEventListener('click', event => {
  repeat = !repeat;
  audio.loop = repeat;
  event.currentTarget.classList.toggle('selected', repeat);
});
audio.addEventListener('play', updatePlayButton);
audio.addEventListener('pause', updatePlayButton);
audio.addEventListener('timeupdate', () => {
  currentTimeEl.textContent = formatTime(audio.currentTime);
  if (Number.isFinite(audio.duration)) progress.value = String(audio.currentTime / audio.duration * 100);
});
audio.addEventListener('loadedmetadata', () => durationEl.textContent = formatTime(audio.duration));
audio.addEventListener('ended', () => { if (!repeat) nextTrack(); });
progress.addEventListener('input', () => {
  if (Number.isFinite(audio.duration)) audio.currentTime = Number(progress.value) / 100 * audio.duration;
});
document.querySelector('#volume').addEventListener('input', event => audio.volume = Number(event.target.value));
audio.volume = 0.75;

function renderSearch(query) {
  const target = document.querySelector('#searchResults');
  if (!target) return;
  target.innerHTML = '';
  const term = String(query || '').trim().toLocaleLowerCase('ru');
  const matches = queue.filter(track => (track.title + ' ' + track.artist).toLocaleLowerCase('ru').includes(term));
  const artists = (window.SONORA_ARTISTS || []).filter(artist =>
    !term || [artist.name, artist.genre, artist.bio].filter(Boolean).join(' ').toLocaleLowerCase('ru').includes(term)
  );
  if (!term) {
    if (!artists.length) {
      target.innerHTML = '<div class="empty-catalog"><span>⌕</span><b>Начни вводить имя артиста</b><small>Поиск работает по исполнителям и трекам.</small></div>';
      return;
    }
  }
  if (matches.length) {
    const heading=document.createElement('h3');heading.className='search-group-title';heading.textContent='Треки';target.append(heading);
    matches.forEach(track => {
      const card=document.createElement('button');card.className='search-result-track';card.type='button';
      card.innerHTML='<span class="search-result-icon">♫</span><span class="search-result-copy"><b></b><small></small></span>';
      card.querySelector('b').textContent=track.title;card.querySelector('small').textContent=track.artist;
      card.addEventListener('click',()=>playTrack(queue.indexOf(track)));target.append(card);
    });
  }
  if (artists.length) {
    const heading=document.createElement('h3');heading.className='search-group-title';heading.textContent='Исполнители';target.append(heading);
    const grid=document.createElement('div');grid.className='artist-grid search-artist-grid';
    artists.forEach(artist=>{
      const card=document.createElement('button');card.type='button';card.className='artist-card search-artist-card';
      const photo=document.createElement('div');photo.className='artist-photo';
      if(artist.avatar_url)photo.style.backgroundImage='url("'+String(artist.avatar_url).replace(/"/g,'%22')+'")';
      else photo.textContent=(artist.name||'S').slice(0,1).toUpperCase();
      const info=document.createElement('div');info.className='artist-card-info';
      const name=document.createElement('b');name.textContent=artist.name||'Исполнитель';
      if(artist.is_verified){const mark=document.createElement('span');mark.className='verified-mark';mark.textContent='✓';name.append(mark);}
      const genre=document.createElement('small');genre.textContent=artist.genre||'Исполнитель SONORA MUSIC';
      info.append(name,genre);card.append(photo,info);
      card.addEventListener('click',()=>{document.querySelectorAll('.view').forEach(v=>v.classList.remove('active-view'));document.querySelector('#artistsView')?.classList.add('active-view');document.querySelectorAll('.nav-link').forEach(n=>n.classList.toggle('active',n.dataset.view==='artists'));});
      grid.append(card);
    });
    target.append(grid);
  }
  if (!matches.length && !artists.length) target.innerHTML='<div class="empty-catalog"><span>⌕</span><b>Ничего не найдено</b><small>Попробуй изменить запрос.</small></div>';
}
window.renderSonoraSearch = renderSearch;

document.querySelector('#searchInput').addEventListener('keydown', event => {
  if (event.key === 'Enter') {
    showView('search');
    document.querySelector('#largeSearchInput').value = event.currentTarget.value;
    renderSearch(event.currentTarget.value);
  }
});
document.querySelector('#largeSearchInput').addEventListener('input', event => renderSearch(event.currentTarget.value));
document.querySelector('#playerLike').addEventListener('click', () => {
  if (currentIndex < 0) return;
  const track = queue[currentIndex];
  if (liked.has(track.id)) liked.delete(track.id); else liked.add(track.id);
  updateTrack(track);
});

// The public catalogue will be connected to Supabase in the next stage.
window.SONORA_MUSIC = {
  addTrack(track) {
    if (!track || !track.title || !track.artist) throw new Error('Для трека нужны название и исполнитель.');
    const normalized = { id: track.id || crypto.randomUUID(), title: track.title, artist: track.artist, audio: track.audio || '' };
    queue.push(normalized);
    return normalized.id;
  },
  playTrack,
  getTracks: () => [...queue]
};

// Load the public SONORA MUSIC catalogue from Supabase.
async function loadSonoraCatalogue() {
  const grid = document.querySelector('#releaseGrid');
  try {
    const { data, error } = await window.sonoraSupabase
      .from('sonora_music_tracks')
      .select('id,title,artist,album,cover_url,audio_url,duration_seconds,release_at')
      .order('created_at', { ascending: false });
    if (error) throw error;

    queue.splice(0, queue.length);
    (data || []).forEach(row => queue.push({
      id: row.id,
      title: row.title,
      artist: row.artist,
      album: row.album || '',
      cover: row.cover_url || '',
      audio: row.audio_url || '',
      duration: row.duration_seconds || 0,
      releaseAt: row.release_at || null
    }));

    grid.innerHTML = '';
    if (!queue.length) {
      grid.innerHTML = '<div class="empty-catalog"><span>♫</span><b>Каталог пока пуст</b><small>Новые релизы появятся здесь после публикации.</small></div>';
      return;
    }
    queue.forEach((track, index) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'release-card';
      const cover = document.createElement('div');
      cover.className = 'release-cover';
      if (track.cover) {
        cover.style.backgroundImage = 'url("' + track.cover.replace(/"/g, '%22') + '")';
        cover.classList.add('has-cover');
      } else {
        cover.textContent = '♫';
      }
      const title = document.createElement('b');
      title.textContent = track.title;
      const artist = document.createElement('small');
      artist.textContent = track.artist;
      card.append(cover, title, artist);
      card.addEventListener('click', () => playTrack(index));
      grid.append(card);
    });
  } catch (error) {
    console.error('SONORA MUSIC catalogue:', error);
    grid.innerHTML = '<div class="empty-catalog"><span>!</span><b>Не удалось загрузить каталог</b><small>Проверь подключение к Supabase и права доступа.</small></div>';
  }
}
loadSonoraCatalogue();
