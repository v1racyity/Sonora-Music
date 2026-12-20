(() => {
  const db = window.sonoraSupabase;
  if (!db) { console.error('SONORA: Supabase client is missing. Check CDN and supabase-config.js.'); const grid=document.getElementById('artistsGrid'); if(grid) grid.innerHTML='<div class="artist-load-error">Не удалось подключиться к каталогу. Обнови страницу чуть позже.</div>'; return; }
  const $ = (id) => document.getElementById(id);
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const slugify = (value) => value.toLowerCase().trim().replace(/[^a-zа-яё0-9]+/gi,'-').replace(/^-|-$/g,'') + '-' + Math.random().toString(36).slice(2,7);
  let isAdmin = false;

  function message(id, text, isError=false) {
    const node = $(id);
    if (!node) return;
    node.textContent = text;
    node.style.color = isError ? '#ff9b9b' : 'var(--mint)';
  }

  function prettyDate(value) {
    return new Date(value).toLocaleString('ru-RU',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'});
  }

  async function loadUpcoming() {
    const {data,error} = await db.from('sonora_music_upcoming').select('*').order('release_at',{ascending:true});
    if (error) throw error;
    const target = $('upcomingGrid');
    const list = $('adminUpcomingList');
    if (target) {
      target.innerHTML = '';
      if (!data?.length) target.innerHTML = '<div class="empty-feature"><div class="empty-icon">✳</div><div><h3>Скоро здесь будут премьеры</h3><p>Анонсы появятся после добавления в админ-панели.</p></div></div>';
      (data || []).forEach(item => {
        const card=document.createElement('article');card.className='upcoming-card';
        const cover=document.createElement('div');cover.className='upcoming-cover';
        if(item.cover_url)cover.style.backgroundImage='url("'+item.cover_url.replace(/"/g,'%22')+'")';
        const info=document.createElement('div');info.className='upcoming-info';
        info.innerHTML='<b>'+esc(item.title)+'</b><small>'+esc(item.artist)+'</small><span class="upcoming-date">'+esc(prettyDate(item.release_at))+'</span>';
        if(item.pre_save_url){const link=document.createElement('a');link.href=item.pre_save_url;link.target='_blank';link.rel='noopener noreferrer';link.className='upcoming-presave';link.textContent='Предсохранить ↗';info.append(link);}
        card.append(cover,info);target.append(card);
      });
    }
    if(list && isAdmin){
      $('adminUpcomingCount').textContent=String(data?.length||0);
      list.innerHTML='';
      if(!data?.length){list.innerHTML='<div class="admin-empty">Пока нет запланированных премьер. Создай первую премьеру.</div>';return;}
      (data||[]).forEach(item=>{
        const row=document.createElement('article');row.className='admin-upcoming-card';
        const cover=document.createElement('div');cover.className='admin-upcoming-cover';
        if(item.cover_url)cover.style.backgroundImage='url("'+item.cover_url.replace(/"/g,'%22')+'")';
        const details=document.createElement('div');details.className='admin-upcoming-details';
        details.innerHTML='<b>'+esc(item.title)+'</b><span>'+esc(item.artist)+'</span><small>'+esc(prettyDate(item.release_at))+'</small>';
        const del=document.createElement('button');del.className='admin-delete';del.textContent='Удалить';
        del.addEventListener('click',async()=>{if(!confirm('Удалить анонс «'+item.title+'»?'))return;const {error}=await db.from('sonora_music_upcoming').delete().eq('id',item.id);if(error)return message('upcomingMessage',error.message,true);await loadUpcoming();message('upcomingMessage','Анонс удалён.');});
        row.append(cover,details,del);list.append(row);
      });
    }
  }
  async function loadArtists() {
    const {data,error}=await db.from('sonora_music_artists').select('*').order('is_featured',{ascending:false}).order('name');
    if(error) {
      console.error('SONORA artists query failed:', error);
      window.SONORA_ARTISTS = data || [];
    const activeQuery = document.getElementById('largeSearchInput')?.value || '';
    if (document.getElementById('searchView')?.classList.contains('active-view')) window.renderSonoraSearch?.(activeQuery);
    const grid=$('artistsGrid'), adminGrid=$('adminArtistsGrid');
      const note='<div class="artist-load-error"><b>Не удалось загрузить артистов</b><span>'+esc(error.message||'Ошибка подключения к базе')+'</span><button type="button" class="artist-retry">Повторить загрузку</button></div>';
      if(grid) grid.innerHTML=note;
      if(adminGrid) adminGrid.innerHTML=note;
      document.querySelectorAll('.artist-retry').forEach(button=>button.addEventListener('click',()=>loadArtists().catch(console.error)));
      return;
    }
    // Make the public artist catalogue available to the global search.
    window.SONORA_ARTISTS = Array.isArray(data) ? data : [];
    const activeQuery = document.getElementById('largeSearchInput')?.value || '';
    if (document.getElementById('searchView')?.classList.contains('active-view')) {
      window.renderSonoraSearch?.(activeQuery);
    }

    const grid=$('artistsGrid'), adminGrid=$('adminArtistsGrid');
    if(grid){
      grid.innerHTML='';
      if(!data?.length)grid.innerHTML='<div class="empty-catalog"><span>✦</span><b>Артисты скоро появятся</b><small>Мы готовим каталог исполнителей SONORA.</small></div>';
      (data||[]).forEach(artist=>{
        const card=document.createElement('article');card.className='artist-card';card.tabIndex=0;card.setAttribute('role','link');card.setAttribute('aria-label','Открыть профиль '+(artist.name||'артиста'));
        const photo=document.createElement('div');photo.className='artist-photo';
        if(artist.avatar_url)photo.style.backgroundImage='url("'+String(artist.avatar_url).replace(/"/g,'%22')+'")';else photo.textContent=(artist.name||'S').slice(0,1).toUpperCase();
        const imageTag=document.createElement('span');imageTag.className='artist-card-tag';imageTag.textContent=artist.is_featured?'SONORA SELECT':'SONORA ARTIST';photo.append(imageTag);
        const info=document.createElement('div');info.className='artist-card-info';
        const name=document.createElement('b');name.className='artist-card-name';name.textContent=artist.name||'Исполнитель';
        if(artist.is_verified){const mark=document.createElement('span');mark.className='verified-mark';mark.title='Подтверждённый исполнитель';mark.textContent='✓';name.append(mark);}
        const genre=document.createElement('small');genre.className='artist-card-genre';genre.textContent=artist.genre||'Исполнитель SONORA MUSIC';
        info.append(name,genre);
        if(artist.bio){const bio=document.createElement('p');bio.className='artist-card-bio';bio.textContent=artist.bio;info.append(bio);}
        const link=document.createElement('span');link.className='artist-card-open';link.textContent='Открыть профиль ↗';info.append(link);
        const open=()=>window.openSonoraArtist?.(artist);
        card.append(photo,info);card.addEventListener('click',open);card.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();open();}});grid.append(card);
      });
    }
    if(adminGrid && isAdmin){
      $('adminArtistCount').textContent=String(data?.length||0);
      adminGrid.innerHTML='';
      if(!data?.length){adminGrid.innerHTML='<div class="admin-empty">Карточек пока нет. Добавь первого исполнителя.</div>';return;}
      (data||[]).forEach(artist=>{
        const card=document.createElement('article');card.className='admin-artist-card';
        const photo=document.createElement('div');photo.className='admin-artist-photo';
        if(artist.avatar_url)photo.style.backgroundImage='url("'+artist.avatar_url.replace(/"/g,'%22')+'")';else photo.textContent=(artist.name||'S').slice(0,1).toUpperCase();
        const info=document.createElement('div');info.className='admin-artist-info';
        info.innerHTML='<b>'+esc(artist.name)+(artist.is_verified?' <span class="verified-mark">✓</span>':'')+'</b><small>'+esc(artist.genre||'Жанр не указан')+'</small>';
        const actions=document.createElement('div');actions.className='admin-artist-actions';
        const edit=document.createElement('button');edit.type='button';edit.className='admin-edit';edit.textContent='Изменить';
        edit.addEventListener('click',()=>{
          $('artistEditId').value=artist.id;
          $('artistName').value=artist.name||'';
          $('artistGenre').value=artist.genre||'';
          $('artistAvatar').value=artist.avatar_url||'';
          $('artistBanner').value=artist.banner_url||'';
          $('artistBio').value=artist.bio||'';
          $('artistVerified').checked=!!artist.is_verified;
          $('artistFormTitle').textContent='Редактирование артиста';
          $('artistSubmit').textContent='Сохранить изменения';
          $('showArtistForm').textContent='＋ Добавить артиста';
          $('artistForm').hidden=false;
          $('artistName').focus();
          $('artistForm').scrollIntoView({behavior:'smooth',block:'center'});
        });
        const del=document.createElement('button');del.type='button';del.className='admin-delete';del.textContent='Удалить';
        del.addEventListener('click',async()=>{if(!confirm('Удалить карточку «'+artist.name+'»?'))return;const {error}=await db.from('sonora_music_artists').delete().eq('id',artist.id);if(error)return message('artistMessage',error.message,true);await loadArtists();message('artistMessage','Карточка удалена.');});
        actions.append(edit,del);card.append(photo,info,actions);adminGrid.append(card);
      });
    }
  }
  async function loadArtistPlaylistsAdmin(){
    if(!isAdmin)return;const target=$('adminArtistPlaylists');if(!target)return;
    const {data,error}=await db.from('sonora_artist_playlists').select('id,title,artist_id,is_published,cover_url').order('created_at',{ascending:false});
    if(error){target.textContent='Не удалось загрузить плейлисты: '+error.message;return;}target.innerHTML='';
    if(!data?.length){target.innerHTML='<div class="admin-empty">Плейлисты пока не созданы.</div>';return;}
    data.forEach(item=>{const row=document.createElement('article');row.className='admin-playlist-row';const img=document.createElement('img');img.alt='';img.src=item.cover_url||'';if(!item.cover_url)img.style.display='none';const copy=document.createElement('div');copy.className='admin-playlist-row-copy';const title=document.createElement('b');title.textContent=item.title;const artist=(window.SONORA_ARTISTS||[]).find(a=>a.id===item.artist_id);const sub=document.createElement('small');sub.textContent=(artist?.name||'Артист')+' · '+(item.is_published?'Опубликован':'Скрыт');copy.append(title,sub);const del=document.createElement('button');del.type='button';del.className='admin-delete';del.textContent='Удалить';del.addEventListener('click',async()=>{if(!confirm('Удалить плейлист «'+item.title+'»?'))return;const {error}=await db.from('sonora_artist_playlists').delete().eq('id',item.id);if(error)return message('artistPlaylistMessage',error.message,true);await loadArtistPlaylistsAdmin();message('artistPlaylistMessage','Плейлист удалён.');});row.append(img,copy,del);target.append(row);});
  }
  function populateArtistPlaylistForm(){
    const artistSelect=$('artistPlaylistArtist'),tracksBox=$('artistPlaylistTracks');if(!artistSelect||!tracksBox)return;
    artistSelect.innerHTML='<option value="">Выбери артиста</option>';
    (window.SONORA_ARTISTS||[]).forEach(artist=>{const option=document.createElement('option');option.value=artist.id;option.textContent=artist.name;artistSelect.append(option);});
    tracksBox.innerHTML='';(window.SONORA_MUSIC?.getTracks?.()||[]).forEach(track=>{const label=document.createElement('label');label.className='playlist-track-option';const check=document.createElement('input');check.type='checkbox';check.value=track.id;const text=document.createElement('span');text.textContent=track.artist+' — '+track.title;label.append(check,text);tracksBox.append(label);});
  }
  async function checkSession() {
    const {data,error}=await db.auth.getSession();
    if(error) { message('adminMessage',error.message,true); return; }
    const user=data.session?.user;
    isAdmin=!!user && user.app_metadata?.role==='admin';
    $('adminLoginBox').hidden=isAdmin;
    $('adminWorkspace').hidden=!isAdmin;
    $('adminEntry').classList.toggle('admin-entry-active',isAdmin);
    if (isAdmin) {
      await Promise.all([loadUpcoming(),loadArtists()]); await loadArtistPlaylistsAdmin();
    }
  }

  $('adminEntry')?.addEventListener('click',()=>window.showSonoraView?.('admin'));
  document.querySelectorAll('[data-admin-tab]').forEach(tab=>tab.addEventListener('click',()=>{document.querySelectorAll('[data-admin-tab]').forEach(t=>t.classList.toggle('active',t===tab));document.querySelectorAll('.admin-section').forEach(section=>section.classList.toggle('active',section.id==='admin'+tab.dataset.adminTab[0].toUpperCase()+tab.dataset.adminTab.slice(1)+'Section'));}));
  function resetArtistForm(){
    $('artistForm').reset();
    $('artistEditId').value='';
    $('artistFormTitle').textContent='Новый исполнитель';
    $('artistSubmit').textContent='Сохранить исполнителя';
    $('artistForm').hidden=true;
  }
  $('showArtistForm')?.addEventListener('click',()=>{
    resetArtistForm();
    $('artistForm').hidden=false;
    $('artistName').focus();
  });
  $('showUpcomingForm')?.addEventListener('click',()=>{$('upcomingForm').hidden=false;$('upcomingTitle').focus();});
  $('showArtistPlaylistForm')?.addEventListener('click',()=>{populateArtistPlaylistForm();$('artistPlaylistForm').hidden=false;$('artistPlaylistTitle').focus();});
  $('artistPlaylistForm')?.addEventListener('submit',async event=>{
    event.preventDefault();if(!isAdmin)return;const artistId=$('artistPlaylistArtist').value;
    const selected=[...document.querySelectorAll('#artistPlaylistTracks input:checked')].map(input=>input.value);
    if(!artistId){message('artistPlaylistMessage','Выбери артиста.',true);return;}if(!selected.length){message('artistPlaylistMessage','Добавь хотя бы один релиз.',true);return;}
    const {data,error}=await db.from('sonora_artist_playlists').insert({artist_id:artistId,title:$('artistPlaylistTitle').value.trim(),description:$('artistPlaylistDescription').value.trim(),cover_url:$('artistPlaylistCover').value.trim(),is_published:$('artistPlaylistPublished').checked}).select('id').single();
    if(error){message('artistPlaylistMessage',error.message,true);return;}
    const saved=await db.from('sonora_artist_playlist_tracks').insert(selected.map((track_id,position)=>({playlist_id:data.id,track_id,position})));
    if(saved.error){await db.from('sonora_artist_playlists').delete().eq('id',data.id);message('artistPlaylistMessage','Не удалось добавить треки: '+saved.error.message,true);return;}
    $('artistPlaylistForm').reset();$('artistPlaylistForm').hidden=true;await loadArtistPlaylistsAdmin();message('artistPlaylistMessage','Плейлист добавлен в профиль артиста.');
  });
  document.querySelectorAll('[data-close-form]').forEach(button=>button.addEventListener('click',()=>{
    if(button.dataset.closeForm==='artistForm') resetArtistForm();
    else $(button.dataset.closeForm).hidden=true;
  }));
  document.querySelector('[data-view="artists"]')?.addEventListener('click',()=>loadArtists().catch(e=>console.error(e)));
  document.querySelector('[data-view="admin"]')?.addEventListener('click',()=>checkSession().catch(e=>message('adminMessage',e.message,true)));

  $('adminLoginForm')?.addEventListener('submit',async event=>{
    event.preventDefault();
    message('adminMessage','Проверяем доступ…');
    const {data,error}=await db.auth.signInWithPassword({email:$('adminEmail').value.trim(),password:$('adminPassword').value});
    if(error){message('adminMessage',error.message,true);return;}
    if(data.user?.app_metadata?.role!=='admin'){
      await db.auth.signOut();
      message('adminMessage','У этого аккаунта нет роли администратора.',true);
      return;
    }
    message('adminMessage','Вход выполнен.');
    await checkSession();
  });

  $('adminLogout')?.addEventListener('click',async()=>{await db.auth.signOut();isAdmin=false;$('adminWorkspace').hidden=true;$('adminLoginBox').hidden=false;message('adminMessage','Вы вышли из панели.');});

  $('artistForm')?.addEventListener('submit',async event=>{
    event.preventDefault();
    if(!isAdmin)return;
    const name=$('artistName').value.trim();
    const payload={name,genre:$('artistGenre').value.trim(),avatar_url:$('artistAvatar').value.trim(),banner_url:$('artistBanner').value.trim(),bio:$('artistBio').value.trim(),is_verified:$('artistVerified').checked};
    const editId=$('artistEditId').value;
    if(editId){
      const {error}=await db.from('sonora_music_artists').update(payload).eq('id',editId);
      if(error){message('artistMessage',error.message,true);return;}
      resetArtistForm();
      await loadArtists();
      message('artistMessage','Карточка артиста обновлена.');
    }else{
      payload.slug=slugify(name);
      const {error}=await db.from('sonora_music_artists').insert(payload);
      if(error){message('artistMessage',error.message,true);return;}
      resetArtistForm();
      await loadArtists();
      message('artistMessage','Исполнитель добавлен в каталог.');
    }
  });

  $('upcomingForm')?.addEventListener('submit',async event=>{
    event.preventDefault();
    if(!isAdmin)return;
    const releaseAt=new Date($('upcomingDate').value);
    if(!Number.isFinite(releaseAt.getTime()) || releaseAt.getTime()<=Date.now()){message('upcomingMessage','Дата премьеры должна быть в будущем.',true);return;}
    const payload={title:$('upcomingTitle').value.trim(),artist:$('upcomingArtist').value.trim(),cover_url:$('upcomingCover').value.trim(),release_at:releaseAt.toISOString(),pre_save_url:$('upcomingPresave').value.trim(),description:$('upcomingDescription').value.trim()};
    const {error}=await db.from('sonora_music_upcoming').insert(payload);
    if(error){message('upcomingMessage',error.message,true);return;}
    event.currentTarget.reset();
    event.currentTarget.hidden=true;
    await loadUpcoming();
    message('upcomingMessage','Премьера запланирована и появится на главной.');
  });

  db.auth.onAuthStateChange((_event)=>{setTimeout(()=>checkSession().catch(e=>message('adminMessage',e.message,true)),0);});
  Promise.all([loadUpcoming(),loadArtists()]).catch(error=>{console.error('SONORA public sections:',error); const grid=$('artistsGrid'); if(grid) grid.innerHTML='<div class="artist-load-error">Ошибка загрузки. Нажми «Повторить» после обновления страницы.</div>'; });
  checkSession().catch(error=>console.warn('SONORA admin:',error.message));
  window.showSonoraView = (name) => {
    document.querySelectorAll('.view').forEach(node=>node.classList.toggle('active-view',node.id===name+'View'));
    document.querySelectorAll('.nav-link').forEach(node=>node.classList.toggle('active',node.dataset.view===name));
  };
})();