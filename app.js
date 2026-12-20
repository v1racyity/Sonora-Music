const audio = document.querySelector('#audio');
const playButton = document.querySelector('#playButton');
const progress = document.querySelector('#progress');
const currentTimeEl = document.querySelector('#currentTime');
const durationEl = document.querySelector('#duration');
const queue = [];
let activeQueue = queue;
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
  artistDetail: document.querySelector('#artistDetailView'),
  admin: document.querySelector('#adminView')
};

function showView(name) {
  Object.entries(views).forEach(([key, view]) => view.classList.toggle('active-view', key === name));
  document.querySelectorAll('.nav-link, .mobile-tab').forEach(button => button.classList.toggle('active', button.dataset.view === name));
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
  const playerArt=document.querySelector('#playerArt');
  playerArt.textContent = '♫';
  if(track.cover){playerArt.style.backgroundImage='url("'+String(track.cover).replace(/"/g,'%22')+'")';playerArt.classList.add('has-art');}else{playerArt.style.backgroundImage='';playerArt.classList.remove('has-art');}
  syncReleasePlayState();
  document.querySelector('#playerLike').classList.toggle('liked', liked.has(track.id));
  document.querySelector('#playerLike').textContent = liked.has(track.id) ? '♥' : '♡';
}
function playTrack(index) {
  if (!activeQueue.length) return;
  currentIndex = (index + activeQueue.length) % activeQueue.length;
  const track = activeQueue[currentIndex];
  if (!track.audio) {
    document.querySelector('#playerTitle').textContent = track.title;
    document.querySelector('#playerArtist').textContent = 'Аудиофайл пока не добавлен';
    return;
  }
  if(audio.src!==track.audio) audio.src = track.audio;
  updateTrack(track);
  audio.play().then(()=>{updatePlayButton();syncReleasePlayState();}).catch(() => {
    document.querySelector('#playerArtist').textContent = 'Не удалось воспроизвести аудио';
    updatePlayButton();
  });
}
function nextTrack() {
  if (!activeQueue.length) return;
  const next = shuffle ? Math.floor(Math.random() * activeQueue.length) : currentIndex + 1;
  playTrack(next >= activeQueue.length ? 0 : next);
}
playButton.addEventListener('click', () => {
  if (!audio.src) return;
  if (audio.paused) audio.play().catch(() => {}); else audio.pause();
  updatePlayButton();
  syncReleasePlayState();
});
document.querySelector('#nextButton').addEventListener('click', nextTrack);
document.querySelector('#prevButton').addEventListener('click', () => {
  if (audio.currentTime > 3) audio.currentTime = 0;
  else playTrack(currentIndex - 1 < 0 ? activeQueue.length - 1 : currentIndex - 1);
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
audio.addEventListener('play', ()=>{
 updatePlayButton();syncReleasePlayState();
 const track=activeQueue[currentIndex];
 if(track?.id){const artist=(window.SONORA_ARTISTS||[]).find(item=>(item.name||'').trim().toLocaleLowerCase('ru')===(track.artist||'').trim().toLocaleLowerCase('ru'));if(artist?.id)window.sonoraSupabase.from('sonora_artist_play_events').insert({artist_id:artist.id,track_id:track.id,visitor_key:getSonoraPlaySessionKey()}).then(({error})=>{if(error&&error.code!=='23505')console.warn('SONORA play stats:',error.message);if(!error&&document.querySelector('#artistDetailView')?.classList.contains('active-view'))loadArtistStats(artist);});}
});
audio.addEventListener('pause', ()=>{updatePlayButton();syncReleasePlayState();});
audio.addEventListener('timeupdate', () => {
  currentTimeEl.textContent = formatTime(audio.currentTime);
  if (Number.isFinite(audio.duration)) progress.value = String(audio.currentTime / audio.duration * 100);
  updateSyncedLyrics();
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
      const imageTag=document.createElement('span');imageTag.className='artist-card-tag';imageTag.textContent=artist.is_featured?'SONORA SELECT':'SONORA ARTIST';photo.append(imageTag);
      const info=document.createElement('div');info.className='artist-card-info';
      const name=document.createElement('b');name.className='artist-card-name';name.textContent=artist.name||'Исполнитель';
      if(artist.is_verified){const mark=document.createElement('span');mark.className='verified-mark';mark.title='Подтверждённый исполнитель';mark.textContent='✓';name.append(mark);}
      const genre=document.createElement('small');genre.className='artist-card-genre';genre.textContent=artist.genre||'Исполнитель SONORA MUSIC';
      info.append(name,genre);
      if(artist.bio){const bio=document.createElement('p');bio.className='artist-card-bio';bio.textContent=artist.bio;info.append(bio);}
      const link=document.createElement('span');link.className='artist-card-open';link.textContent='Открыть профиль ↗';info.append(link);
      card.append(photo,info);card.addEventListener('click',()=>window.openSonoraArtist?.(artist));
      grid.append(card);
    });
    target.append(grid);
  }
  if (!matches.length && !artists.length) target.innerHTML='<div class="empty-catalog"><span>⌕</span><b>Ничего не найдено</b><small>Попробуй изменить запрос.</small></div>';
}
window.renderSonoraSearch = renderSearch;

function getSonoraPlaySessionKey(){try{let key=sessionStorage.getItem('sonora_play_session');if(!key){key=crypto.randomUUID();sessionStorage.setItem('sonora_play_session',key);}return key;}catch(_){return crypto.randomUUID();}}
function getSonoraVisitorKey(){try{let key=localStorage.getItem('sonora_visitor_key');if(!key){key=crypto.randomUUID();localStorage.setItem('sonora_visitor_key',key);}return key;}catch(_){return crypto.randomUUID();}}
function formatCompact(value){const n=Number(value)||0;return new Intl.NumberFormat('ru-RU',{notation:n>=1000?'compact':'standard',maximumFractionDigits:1}).format(n);}
async function loadArtistStats(artist){
 const stats=document.querySelector('#artistProfileStats'),likeButton=document.querySelector('#artistProfileLike');if(!stats)return;
 const {data,error}=await window.sonoraSupabase.rpc('get_sonora_artist_stats',{p_artist_id:artist.id});
 if(error){console.warn('SONORA artist stats:',error.message);return;}
 const row=Array.isArray(data)?data[0]:data;if(!row)return;
 stats.innerHTML='';
 [['plays','прослушиваний'],['likes','лайков'],['releases','релизов']].forEach(([key,label])=>{const item=document.createElement('div');item.className='artist-stat';const value=document.createElement('b');value.textContent=formatCompact(row[key]);const caption=document.createElement('span');caption.textContent=label;item.append(value,caption);stats.append(item);});
 if(likeButton){const ids=JSON.parse(localStorage.getItem('sonora_liked_artist_ids')||'[]');const liked=ids.includes(artist.id);likeButton.classList.toggle('is-liked',liked);likeButton.dataset.liked=liked?'true':'false';likeButton.innerHTML=(liked?'♥':'♡')+' <span>'+(liked?'Нравится':'Мне нравится')+'</span>';}
}
async function loadArtistPlaylists(artist){
 const section=document.querySelector('#artistProfilePlaylists');if(!section)return;section.innerHTML='';
 const {data:lists,error}=await window.sonoraSupabase.from('sonora_artist_playlists').select('id,title,description,cover_url').eq('artist_id',artist.id).eq('is_published',true).order('created_at',{ascending:false});
 if(error){console.warn('SONORA artist playlists:',error.message);section.innerHTML='<div class="artist-empty-state">Подборки временно недоступны.</div>';return;}
 if(!lists?.length){section.innerHTML='<div class="artist-empty-state">Авторские плейлисты скоро появятся.</div>';return;}
 for(const list of lists){
  const {data:items}=await window.sonoraSupabase.from('sonora_artist_playlist_tracks').select('track_id,position').eq('playlist_id',list.id).order('position');
  const card=document.createElement('article');card.className='artist-playlist-card';const cover=document.createElement('div');cover.className='artist-playlist-cover';
  if(list.cover_url)cover.style.backgroundImage='url("'+String(list.cover_url).replace(/"/g,'%22')+'")';else cover.textContent='♫';
  const copy=document.createElement('div');copy.className='artist-playlist-copy';const title=document.createElement('b');title.textContent=list.title;const desc=document.createElement('p');desc.textContent=list.description||'Подборка артиста';const count=document.createElement('small');count.textContent=(items?.length||0)+' треков';
  const play=document.createElement('button');play.type='button';play.className='artist-playlist-play';play.textContent='▶ Слушать';play.addEventListener('click',()=>{const ordered=(items||[]).map(item=>queue.find(track=>track.id===item.track_id)).filter(Boolean);if(!ordered.length)return;activeQueue=ordered;playTrack(0);});
  copy.append(title,desc,count,play);card.append(cover,copy);section.append(card);
 }
}
function openArtistProfile(artist){
 if(!artist)return;const view=document.querySelector('#artistDetailView');if(!view)return;
 document.querySelectorAll('.view').forEach(v=>v.classList.remove('active-view'));view.classList.add('active-view');
 document.querySelectorAll('.nav-link, .mobile-tab').forEach(n=>n.classList.toggle('active',n.dataset.view==='artists'));
 const photo=document.querySelector('#artistDetailPhoto');photo.style.backgroundImage=artist.avatar_url?'url("'+String(artist.avatar_url).replace(/"/g,'%22')+'")':'';photo.textContent=artist.avatar_url?'':(artist.name||'S').slice(0,1).toUpperCase();
 const banner=document.querySelector('#artistDetailBanner');banner.style.backgroundImage=artist.banner_url?'linear-gradient(90deg,rgba(7,11,14,.18),rgba(7,11,14,.8)),url("'+String(artist.banner_url).replace(/"/g,'%22')+'")':'';
 document.querySelector('#artistDetailName').textContent=artist.name||'Исполнитель';document.querySelector('#artistDetailGenre').textContent=artist.genre||'Артист SONORA MUSIC';document.querySelector('#artistDetailBio').textContent=artist.bio||'Биография артиста скоро появится.';document.querySelector('#artistDetailVerified').hidden=!artist.is_verified;
 const releases=document.querySelector('#artistDetailReleases');releases.innerHTML='';
 const found=queue.map((track,index)=>({track,index})).filter(x=>(x.track.artist||'').trim().toLocaleLowerCase('ru')===(artist.name||'').trim().toLocaleLowerCase('ru'));
 if(!found.length)releases.innerHTML='<div class="empty-catalog"><span>♫</span><b>Релизы скоро появятся</b><small>Новые треки этого артиста появятся здесь после публикации.</small></div>';
 found.forEach(({track,index})=>{const card=document.createElement('button');card.type='button';card.className='release-card';const cover=document.createElement('div');cover.className='release-cover';if(track.cover){cover.style.backgroundImage='url("'+String(track.cover).replace(/"/g,'%22')+'")';cover.classList.add('has-cover');}else cover.textContent='♫';const title=document.createElement('b');title.textContent=track.title||'Без названия';const meta=document.createElement('small');meta.textContent=track.album||'Сингл';card.append(cover,title,meta);card.addEventListener('click',()=>openRelease(track,index));releases.append(card);});
 const likeButton=document.querySelector('#artistProfileLike');if(likeButton)likeButton.onclick=async()=>{const visitor=getSonoraVisitorKey(),already=likeButton.dataset.liked==='true';likeButton.disabled=true;const result=already?await window.sonoraSupabase.from('sonora_artist_profile_likes').delete().eq('artist_id',artist.id).eq('visitor_key',visitor):await window.sonoraSupabase.from('sonora_artist_profile_likes').insert({artist_id:artist.id,visitor_key:visitor});likeButton.disabled=false;if(result.error){console.warn('SONORA profile like:',result.error.message);return;}const ids=JSON.parse(localStorage.getItem('sonora_liked_artist_ids')||'[]');localStorage.setItem('sonora_liked_artist_ids',JSON.stringify(already?ids.filter(id=>id!==artist.id):[...new Set([...ids,artist.id])]));loadArtistStats(artist);};
 loadArtistStats(artist);loadArtistPlaylists(artist);
}
window.openSonoraArtist=openArtistProfile;
document.querySelector('#artistDetailBack')?.addEventListener('click',()=>showView('artists'));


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

// Release detail and synchronized lyrics presentation.
let activeReleaseIndex=-1;
let lastSyncedLyricIndex=-2;
function openRelease(track,index){
  activeQueue=queue;
  activeReleaseIndex=index;
  const modal=document.querySelector('#releaseDetail');
  const cover=document.querySelector('#detailCover');
  cover.style.backgroundImage=track.cover?'url("'+String(track.cover).replace(/"/g,'%22')+'")':'';
  cover.textContent=track.cover?'':'♫';
  document.querySelector('#detailTitle').textContent=track.title||'Без названия';
  document.querySelector('#detailArtist').textContent=track.artist||'Неизвестный артист';
  document.querySelector('#detailAlbum').textContent=track.album||'Сингл';
  document.querySelector('#detailDate').textContent=track.releaseAt?new Date(track.releaseAt).toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'}):'Релиз SONORA MUSIC';
  document.querySelector('#detailPlay').textContent=(currentIndex===index&&!audio.paused)?'Ⅱ Пауза':'▶ Слушать';
  renderReleaseLyrics(track);
  modal.hidden=false;
  document.body.classList.add('release-open');
  playTrack(index);
}
function closeRelease(){
  document.querySelector('#releaseDetail').hidden=true;
  document.body.classList.remove('release-open');
}
function syncReleasePlayState(){
  const button=document.querySelector('#detailPlay');
  if(button && activeReleaseIndex>=0)button.textContent=(currentIndex===activeReleaseIndex&&!audio.paused)?'Ⅱ Пауза':'▶ Слушать';
}
function renderReleaseLyrics(track){
  const target=document.querySelector('#lyricsContent');
  const lyrics=Array.isArray(track.lyrics)?track.lyrics:[];
  target.innerHTML='';
  if(!lyrics.length){
    target.innerHTML='<div class="lyrics-empty"><span>♫</span><b>Текст песни скоро появится</b><small>Артист сможет добавить текст и таймкоды в Sonora For Artist.</small></div>';
    return;
  }
  lyrics.forEach((line,i)=>{
    const row=document.createElement('button');row.type='button';row.className='lyric-line';row.dataset.lyricIndex=String(i);
    row.textContent=line.text||'';
    row.addEventListener('click',()=>{if(line.time!=null && Number.isFinite(Number(line.time)))audio.currentTime=Number(line.time);});
    target.append(row);
  });
  updateSyncedLyrics();
}
function updateSyncedLyrics(){
  const track=queue[activeReleaseIndex];
  const target=document.querySelector('#lyricsContent');
  if(!track||!target||!Array.isArray(track.lyrics)||!track.lyrics.length)return;
  const lines=track.lyrics;
  let active=-1;
  for(let i=0;i<lines.length;i++){
    if(lines[i].time!=null && Number(lines[i].time)<=audio.currentTime) active=i;
  }
  target.querySelectorAll('.lyric-line').forEach((node,i)=>node.classList.toggle('lyric-active',i===active));
  if(active!==lastSyncedLyricIndex){
    lastSyncedLyricIndex=active;
    if(active>=0){const node=target.querySelector('[data-lyric-index="'+active+'"]');node?.scrollIntoView({behavior:'auto',block:'center'});}
  }
}
document.querySelector('#detailClose')?.addEventListener('click',closeRelease);
document.querySelector('#releaseDetail')?.addEventListener('click',event=>{if(event.target.id==='releaseDetail')closeRelease();});
document.querySelector('#detailPlay')?.addEventListener('click',()=>{
  if(activeReleaseIndex<0)return;
  if(currentIndex===activeReleaseIndex&&!audio.paused){audio.pause();return;}
  if(currentIndex===activeReleaseIndex&&audio.src){audio.play().catch(()=>{});return;}
  playTrack(activeReleaseIndex);
});
document.addEventListener('keydown',event=>{if(event.key==='Escape')closeRelease();});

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
      releaseAt: row.release_at || null,
      lyrics: []
    }));

    // Lyrics use the same release UUID in both apps. Only published tracks
    // are readable publicly; the matching RLS policy enforces that boundary.
    const releaseIds = queue.map(track => track.id);
    if (releaseIds.length) {
      const { data: lyricRows, error: lyricsError } = await window.sonoraSupabase
        .from('artist_lyrics')
        .select('release_id,lyrics')
        .in('release_id', releaseIds);
      if (lyricsError) {
        console.warn('SONORA MUSIC lyrics:', lyricsError.message);
      } else {
        const lyricsByRelease = new Map((lyricRows || []).map(row => [row.release_id, row.lyrics || '']));
        queue.forEach(track => {
          const raw = lyricsByRelease.get(track.id);
          if (!raw) return;
          track.lyrics = raw.split(/\r?\n/).map(line => {
            const value = line.trim();
            if (!value) return null;
            const match = value.match(/^\[(\d{1,}):(\d{2})(?:[.:](\d{1,3}))?\]\s*(.*)$/);
            if (!match) return { time: null, text: value };
            const fraction = (match[3] || '0').padEnd(3, '0').slice(0, 3);
            return {
              time: Number(match[1]) * 60 + Number(match[2]) + Number(fraction) / 1000,
              text: match[4].trim()
            };
          }).filter(line => line && line.text);
        });
      }
    }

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
      card.addEventListener('click', () => openRelease(track,index));
      grid.append(card);
    });
  } catch (error) {
    console.error('SONORA MUSIC catalogue:', error);
    grid.innerHTML = '<div class="empty-catalog"><span>!</span><b>Не удалось загрузить каталог</b><small>Проверь подключение к Supabase и права доступа.</small></div>';
  }
}
loadSonoraCatalogue();
