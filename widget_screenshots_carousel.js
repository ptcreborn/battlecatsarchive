(() => {
    const carousel = document.getElementById('mainCarousel');
    if (!carousel) return;

    const track = carousel.querySelector('.sui-carousel-track');
    const slides = Array.from(track.children);
    const nextBtn = carousel.querySelector('.sui-carousel-next');
    const prevBtn = carousel.querySelector('.sui-carousel-prev');
    const dotsContainer = carousel.querySelector('.sui-carousel-dots');

    let currentIndex = 0;
    let autoplayTimer;

    slides.forEach((_, idx) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = `sui-carousel-dot ${idx === 0 ? 'active' : ''}`;
      dot.setAttribute('aria-label', `Go to slide ${idx + 1}`);
      dot.addEventListener('click', () => goToSlide(idx));
      dotsContainer.appendChild(dot);
    });

    const dots = Array.from(dotsContainer.children);

    function goToSlide(index) {
      if (index < 0) index = slides.length - 1;
      if (index >= slides.length) index = 0;
      currentIndex = index;

      track.style.transform = `translateX(-${currentIndex * 100}%)`;

      dots.forEach((dot, idx) => {
        dot.classList.toggle('active', idx === currentIndex);
      });
    }

    nextBtn.addEventListener('click', () => goToSlide(currentIndex + 1));
    prevBtn.addEventListener('click', () => goToSlide(currentIndex - 1));

    function startAutoplay() {
      stopAutoplay();
      autoplayTimer = setInterval(() => goToSlide(currentIndex + 1), 4000);
    }

    function stopAutoplay() {
      clearInterval(autoplayTimer);
    }

    carousel.addEventListener('mouseenter', stopAutoplay);
    carousel.addEventListener('mouseleave', startAutoplay);

    startAutoplay();
  })();
