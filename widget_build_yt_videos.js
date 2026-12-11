(() => {
const links = window.mods_yt_links || null;
if (!links) return;

let index = 0;
let player;

const titleEl = document.getElementById("ytTitle");

function extractVideoId(rawUrl) {
    if (typeof rawUrl !== "string") return null;
    const trimmed = rawUrl.trim();
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

    try {
        const u = new URL(normalized);
        if (u.hostname === "youtu.be" || u.hostname === "www.youtu.be") {
            return u.pathname.split("/").filter(Boolean)[0] || null;
        }
        if (u.searchParams.get("v")) {
            return u.searchParams.get("v");
        }
        const parts = u.pathname.split("/").filter(Boolean);
        const idx = parts.findIndex((p) =>
            p === "embed" || p === "shorts" || p === "live" || p === "v"
        );
        return idx !== -1 && parts[idx + 1] ? parts[idx + 1] : null;
    } catch {
        return null;
    }
}

const items = links
    .map((url) => {
        const id = extractVideoId(url);
        return id ? { url, id, watchUrl: `https://www.youtube.com/watch?v=${id}` } : null;
    })
    .filter(Boolean);

const titles = items.map((item) => `Video (${item.id})`);

function updateTitle() {
    if (!items.length || !titleEl) return;
    titleEl.textContent = `${index + 1} / ${items.length} - ${titles[index]}`;
}

function syncTitleFromPlayer(targetIndex = index) {
    if (!player || typeof player.getVideoData !== "function" || !items[targetIndex]) return;
    try {
        const data = player.getVideoData();
        if (data && typeof data.title === "string" && data.title.trim()) {
            titles[targetIndex] = data.title.trim();
            if (targetIndex === index) {
                updateTitle();
            }
        }
    } catch {
        // Ignore if player data is not ready yet
    }
}

async function fetchJsonTitle(endpoint) {
    const res = await fetch(endpoint);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data || typeof data.title !== "string" || !data.title.trim()) {
        throw new Error("Empty title");
    }
    return data.title.trim();
}

async function resolveSingleTitle(item) {
    const encodedUrl = encodeURIComponent(item.watchUrl);
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodedUrl}&format=json`;
    const noembedUrl = `https://noembed.com/embed?url=${encodedUrl}`;

    try {
        return await fetchJsonTitle(oembedUrl);
    } catch {
        return await fetchJsonTitle(noembedUrl);
    }
}

async function fetchTitles() {
    await Promise.all(
        items.map(async (item, i) => {
            try {
                titles[i] = await resolveSingleTitle(item);
            } catch {
                titles[i] = `Video (${item.id})`;
            }
            if (i === index) {
                updateTitle();
            }
        })
    );
}

function nextVideo() {
    if (!items.length) return;
    index = (index + 1) % items.length;
    updateTitle();
    if (player && typeof player.loadVideoById === "function") {
        player.loadVideoById(items[index].id);
    }
}

function prevVideo() {
    if (!items.length) return;
    index = (index - 1 + items.length) % items.length;
    updateTitle();
    if (player && typeof player.loadVideoById === "function") {
        player.loadVideoById(items[index].id);
    }
}

document.getElementById("ytNext")?.addEventListener("click", nextVideo);
document.getElementById("ytPrev")?.addEventListener("click", prevVideo);

fetchTitles();

const prevReady = window.onYouTubeIframeAPIReady;
window.onYouTubeIframeAPIReady = function () {
    if (typeof prevReady === "function") prevReady();
    if (!items.length) return;
    updateTitle();
    player = new YT.Player("ytPlayer", {
        videoId: items[0].id,
        playerVars: {
            autoplay: 1,
            mute: 1,
            rel: 0,
            playsinline: 1
        },
        events: {
            onReady: (e) => {
                e.target.mute();
                e.target.playVideo();
                syncTitleFromPlayer(index);
            },
            onStateChange: (e) => {
                if (e.data === YT.PlayerState.PLAYING || e.data === YT.PlayerState.CUED) {
                    syncTitleFromPlayer(index);
                }
                if (e.data === YT.PlayerState.ENDED) {
                    nextVideo();
                }
            }
        }
    });
};

if (!window.YT || !window.YT.Player) {
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(tag);
} else {
    window.onYouTubeIframeAPIReady();
}    
})();
