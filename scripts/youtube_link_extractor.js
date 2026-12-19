/**
 * YouTube Bulk Video URL Extractor (Optimized for Agent & Chrome Bookmarklet)
 * Supports: YouTube Search Results (/results), Channel Videos tab, and Playlists.
 * Filters out hidden items, ads, shelves, Shorts, and non-matching playlist entries.
 */
async function extractYouTubeLinks(options = {}) {
  const {
    onlyViewport = false,
    maxCount = 0,
    copyToClipboard = false,
    showAlert = false,
  } = options;

  const isSearch = location.pathname === '/results';
  const seg = location.pathname.split('/')[1] || '';
  const isChannel = seg.startsWith('@') || ['channel', 'c', 'user'].includes(seg);
  const listId = new URLSearchParams(location.search).get('list');
  const pageType = isSearch ? 'search' : isChannel ? 'channel' : 'playlist';

  const selector = isSearch
    ? 'ytd-search #primary ytd-item-section-renderer > #contents > :is(ytd-video-renderer, yt-lockup-view-model)'
    : isChannel
      ? 'ytd-browse[page-subtype="channels"] ytd-rich-grid-renderer > #contents > ytd-rich-item-renderer'
      : 'ytd-playlist-video-list-renderer ytd-playlist-video-renderer, ytd-browse[page-subtype="playlist"] #primary yt-lockup-view-model, ytd-playlist-panel-renderer :is(ytd-playlist-panel-video-renderer, yt-lockup-view-model)';

  const cards = document.querySelectorAll(selector);
  if (!isSearch && !cards.length) {
    const error = isChannel
      ? '채널의 [동영상] 탭을 연 뒤 다시 실행해 주세요.'
      : '유튜브 검색 결과, 재생목록, 채널 [동영상] 탭에서 실행해 주세요.';
    if (showAlert) alert(error);
    return { ok: false, pageType, count: 0, urls: [], error };
  }

  const links = new Set();
  for (const card of cards) {
    if (card.closest('[hidden],[aria-hidden="true"],ytd-shelf-renderer,ytd-reel-shelf-renderer,ytd-ad-slot-renderer')) {
      continue;
    }
    const a =
      card.querySelector('a#video-title[href]') ||
      card.querySelector('a#wc-endpoint[href]') ||
      card.querySelector('yt-lockup-metadata-view-model a[href*="/watch?"]') ||
      card.querySelector('a[href*="/watch?"]');

    if (!a || (typeof a.checkVisibility === 'function' && !a.checkVisibility({ visibilityProperty: true, opacityProperty: true }))) {
      continue;
    }
    if (card.querySelector('a#thumbnail[href*="/shorts/"],[overlay-style="SHORTS"]')) {
      continue;
    }
    if (onlyViewport) {
      const r = card.getBoundingClientRect();
      if (r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) {
        continue;
      }
    }

    const url = new URL(a.href, location.href);
    const id = url.searchParams.get('v');
    if (url.hostname !== location.hostname || url.pathname !== '/watch' || !id || !/^[A-Za-z0-9_-]{11}$/.test(id)) {
      continue;
    }
    if ((isSearch || isChannel) && url.searchParams.has('list')) continue;
    if (!isSearch && listId && url.searchParams.get('list') !== listId) continue;

    links.add('https://www.youtube.com/watch?v=' + id);
    if (maxCount > 0 && links.size >= maxCount) break;
  }

  const urls = [...links];
  if (!urls.length) {
    const error = isSearch
      ? '복사할 일반 영상을 찾지 못했습니다. 검색 결과가 표시된 뒤 다시 실행해 주세요.'
      : isChannel
        ? '복사할 일반 영상을 찾지 못했습니다. 채널의 [동영상] 탭에서 영상 목록이 표시된 뒤 다시 실행해 주세요.'
        : '복사할 재생목록 영상을 찾지 못했습니다. 재생목록을 펼치고 영상 목록이 표시된 뒤 다시 실행해 주세요.';
    if (showAlert) alert(error);
    return { ok: false, pageType, count: 0, urls: [], error };
  }

  let copied = false;
  if (copyToClipboard) {
    try {
      await navigator.clipboard.writeText(urls.join('\n'));
      copied = true;
      if (showAlert) {
        const label = isSearch ? '검색 결과' : isChannel ? '채널' : '재생목록';
        alert(`${label}의 일반 영상 URL을 복사했습니다! (총 ${urls.length}개)`);
      }
    } catch (err) {
      if (showAlert) {
        alert('클립보드 복사가 차단되었습니다. 브라우저의 이 사이트 클립보드 권한을 확인해 주세요.');
      }
    }
  }

  return {
    ok: true,
    pageType,
    count: urls.length,
    copied,
    urls,
    text: urls.join('\n'),
  };
}

// Default agent execution helper when injected directly:
// await extractYouTubeLinks({ maxCount: 30, copyToClipboard: false, showAlert: false });
