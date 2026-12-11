(() => {
const titles = new Array(links.length).fill("Loading title...");
        let index = 0;
        let player;

        const titleEl = document.getElementById("ytTitle");

        function extractVideoId(url) {
            try {
                const u = new URL(url);
                if (u.hostname === "youtu.be") return u.pathname.slice(1).split("/")[0];
                if (u.searchParams.get("v")) return u.searchParams.get("v");
                const parts = u.pathname.split("/").filter(Boolean);
                const idx = parts.findIndex((p) => p === "embed" || p === "shorts" || p === "live");
                return idx !== -1 && parts[idx + 1] ? parts[idx + 1] : null;
            } catch {
                return null;
            }
        }

        const items = links
            .map((url) => ({ url, id: extractVideoId(url) }))
            .filter((item) => Boolean(item.id));

        function updateTitle() {
            if (!items.length) return;
            titleEl.textContent = `${index + 1} / ${items.length} - ${titles[index]}`;
        }

        async function fetchTitles() {
            await Promise.all(
                items.map(async (item, i) => {
                    try {
                        const endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(item.url)}&format=json`;
                        const res = await fetch(endpoint);
                        if (!res.ok) throw new Error("oEmbed failed");
                        const data = await res.json();
                        if (data.title) {
                            titles[i] = data.title;
                            if (i === index) updateTitle();
                        }
                    } catch {
                        titles[i] = item.id;
                        if (i === index) updateTitle();
                    }
                })
            );
        }

        function nextVideo() {
            index = (index + 1) % items.length;
            updateTitle();
            if (player && player.loadVideoById) {
                player.loadVideoById(items[index].id);
            }
        }

        function prevVideo() {
            index = (index - 1 + items.length) % items.length;
            updateTitle();
            if (player && player.loadVideoById) {
                player.loadVideoById(items[index].id);
            }
        }

        document.getElementById("ytNext").addEventListener("click", nextVideo);
        document.getElementById("ytPrev").addEventListener("click", prevVideo);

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
                    },
                    onStateChange: (e) => {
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
