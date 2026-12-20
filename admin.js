(() => {
  const db = window.sonoraSupabase;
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
        const card = document.createElement('article');
        card.className = 'upcoming-card';
        const cover = document.createElement('div');
        cover.className = 'upcoming-cover';
        if (item.cover_url) cover.style.backgroundImage = 'url("' + item.cover_url.replace(/"/g,'%22') + '")';
        const info = document.createElement('div');
        info.className = 'upcoming-info';
        info.innerHTML = '<b>' + esc(item.title) + '</b><small>' + esc(item.artist) + '</small><span class="upcoming-date">' + esc(prettyDate(item.release_at)) + '</span>';
        if (item.pre_save_url) {
          const link = document.createElement('a');
          link.href = item.pre_save_url;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.className = 'upcoming-presave';
          link.textContent = 'Предсохранить ↗';
          info.append(link);
        }
        card.append(cover,info);
        target.append(card);
      });
    }
    if (list && isAdmin) {
      list.innerHTML = '';
      if (!data?.length) list.textContent = 'Пока нет запланированных премьер.';
      (data || []).forEach(item => {
        const row = document.createElement('div');
        row.className = 'admin-row';
        const title = document.createElement('div');
        title.innerHTML = '<b>' + esc(item.title) + '</b><small>' + esc(item.artist) + ' · ' + esc(prettyDate(item.release_at)) + '</small>';
        const del = document.createElement('button');
        del.className = 'admin-delete';
        del.textContent = 'Удалить';
        del.addEventListener('click', async () => {
          if (!confirm('Удалить анонс «' + item.title + '»?')) return;
          const {error} = await db.from('sonora_music_upcoming').delete().eq('id',item.id);
          if (error) return message('upcomingMessage',error.message,true);
          await loadUpcoming();
          message('upcomingMessage','Анонс удалён.');
        });
        row.append(title,del); list.append(row);
      });
    }
  }

  async function loadArtists() {
    const {data,error} = await db.from('sonora_music_artists').select('*').order('is_featured',{ascending:false}).order('name');
    if (error) throw error;
    const grid = $('artistsGrid');
    const list = $('adminArtistsList');
    if (grid) {
      grid.innerHTML = '';
      if (!data?.length) grid.innerHTML = '<div class="empty-catalog"><span>✦</span><b>Артисты скоро появятся</b><small>Мы готовим каталог исполнителей SONORA.</small></div>';
      (data || []).forEach(artist => {
        const card = document.createElement('article');
        card.className = 'artist-card';
        const photo = document.createElement('div');
        photo.className = 'artist-photo';
        if (artist.avatar_url) photo.style.backgroundImage = 'url("' + artist.avatar_url.replace(/"/g,'%22') + '")';
        else photo.textContent = artist.name.slice(0,1).toUpperCase();
        const info = document.createElement('div');
        info.className = 'artist-card-info';
        info.innerHTML = '<b>' + esc(artist.name) + (artist.is_verified ? ' <span class="verified-mark" title="Подтверждённый исполнитель">✓</span>' : '') + '</b><small>' + esc(artist.genre || 'Исполнитель SONORA MUSIC') + '</small>';
        if (artist.bio) { const bio=document.createElement('small'); bio.textContent=artist.bio; info.append(bio); }
        card.append(photo,info); grid.append(card);
      });
    }
    if (list && isAdmin) {
      list.innerHTML = '';
      if (!data?.length) list.textContent = 'Пока нет карточек исполнителей.';
      (data || []).forEach(artist => {
        const row=document.createElement('div'); row.className='admin-row';
        const title=document.createElement('div'); title.innerHTML='<b>'+esc(artist.name)+'</b><small>'+esc(artist.genre||'Жанр не указан')+'</small>';
        const del=document.createElement('button'); del.className='admin-delete'; del.textContent='Удалить';
        del.addEventListener('click',async()=>{if(!confirm('Удалить карточку «'+artist.name+'»?'))return;const {error}=await db.from('sonora_music_artists').delete().eq('id',artist.id);if(error)return message('artistMessage',error.message,true);await loadArtists();message('artistMessage','Карточка удалена.');});
        row.append(title,del);list.append(row);
      });
    }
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
      await Promise.all([loadUpcoming(),loadArtists()]);
    }
  }

  $('adminEntry')?.addEventListener('click',()=>window.showSonoraView?.('admin') || document.querySelector('[data-view="admin"]')?.click());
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
    const payload={name,slug:slugify(name),genre:$('artistGenre').value.trim(),avatar_url:$('artistAvatar').value.trim(),banner_url:$('artistBanner').value.trim(),bio:$('artistBio').value.trim(),is_verified:$('artistVerified').checked};
    const {error}=await db.from('sonora_music_artists').insert(payload);
    if(error){message('artistMessage',error.message,true);return;}
    event.currentTarget.reset();
    await loadArtists();
    message('artistMessage','Исполнитель добавлен в каталог.');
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
    await loadUpcoming();
    message('upcomingMessage','Премьера запланирована и появится на главной.');
  });

  db.auth.onAuthStateChange((_event)=>{setTimeout(()=>checkSession().catch(e=>message('adminMessage',e.message,true)),0);});
  Promise.all([loadUpcoming(),loadArtists()]).catch(error=>console.warn('SONORA public sections:',error.message));
  checkSession().catch(error=>console.warn('SONORA admin:',error.message));
  window.showSonoraView = (name) => {
    document.querySelectorAll('.view').forEach(node=>node.classList.toggle('active-view',node.id===name+'View'));
    document.querySelectorAll('.nav-link').forEach(node=>node.classList.toggle('active',node.dataset.view===name));
  };
})();