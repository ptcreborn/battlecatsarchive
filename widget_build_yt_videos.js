(() => {
    let items = [];
    let titles = [];
    let index = 0;
    let player = null;
    let apiReady = false;
    let loadToken = 0; // invalidates stale title fetches when the list changes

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

    function updateTitle() {
        if (!titleEl) return;
        if (!items.length) {
            titleEl.textContent = "";
            return;
        }
        titleEl.textContent = `${index + 1} / ${items.length} - ${titles[index]}`;
    }

    function syncTitleFromPlayer(targetIndex = index) {
        if (!player || typeof player.getVideoData !== "function" || !items[targetIndex]) return;
        try {
            const data = player.getVideoData();
            if (data && typeof data.title === "string" && data.title.trim()) {
                titles[targetIndex] = data.title.trim();
                if (targetIndex === index) updateTitle();
            }
        } catch {
            // Player data not ready yet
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

    async function fetchTitles(token) {
        await Promise.all(
            items.map(async (item, i) => {
                let title;
                try {
                    title = await resolveSingleTitle(item);
                } catch {
                    title = `Video (${item.id})`;
                }
                // Ignore results that belong to an older list
                if (token !== loadToken) return;
                titles[i] = title;
                if (i === index) updateTitle();
            })
        );
    }

    function playCurrent() {
        if (!player || typeof player.loadVideoById !== "function") return;
        if (items.length) {
            player.loadVideoById(items[index].id);
        } else if (typeof player.stopVideo === "function") {
            player.stopVideo();
        }
    }

    function nextVideo() {
        if (!items.length) return;
        index = (index + 1) % items.length;
        updateTitle();
        playCurrent();
    }

    function prevVideo() {
        if (!items.length) return;
        index = (index - 1 + items.length) % items.length;
        updateTitle();
        playCurrent();
    }

    function createPlayer() {
        if (player || !apiReady || !items.length) return;
        player = new YT.Player("ytPlayer", {
            videoId: items[index].id,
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
    }

    // Reset everything for a new array of links
    function loadLinks(links) {
        const token = ++loadToken;

        items = (Array.isArray(links) ? links : [])
            .map((url) => {
                const id = extractVideoId(url);
                return id ? { url, id, watchUrl: `https://www.youtube.com/watch?v=${id}` } : null;
            })
            .filter(Boolean);

        titles = items.map((item) => `Video (${item.id})`);
        index = 0;
        updateTitle();

        if (player) {
            playCurrent();   // restart from the first video of the new list
        } else {
            createPlayer();  // first load (or API not ready yet -> handled below)
        }

        if (items.length) fetchTitles(token);
    }

    // Make `window.mods_yt_links = [...]` trigger a reset automatically
    let currentLinks = window.mods_yt_links || null;
    Object.defineProperty(window, "mods_yt_links", {
        configurable: true,
        enumerable: true,
        get() {
            return currentLinks;
        },
        set(value) {
            currentLinks = value;
            loadLinks(value);
        }
    });

    // Optional explicit helper, same effect as the assignment
    window.setModsYtLinks = (links) => {
        window.mods_yt_links = links;
    };

    document.getElementById("ytNext")?.addEventListener("click", nextVideo);
    document.getElementById("ytPrev")?.addEventListener("click", prevVideo);

    // YouTube API bootstrap
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function () {
        if (typeof prevReady === "function") prevReady();
        apiReady = true;
        createPlayer();
    };

    if (!window.YT || !window.YT.Player) {
        const tag = document.createElement("script");
        tag.src = "https://www.youtube.com/iframe_api";
        document.head.appendChild(tag);
    } else {
        apiReady = true;
    }

    // Handle links that were already set before this script ran
    if (currentLinks) loadLinks(currentLinks);
})();
