// Homepage 2.0 Animations and Interactions
document.addEventListener('DOMContentLoaded', function() {
  // Add homepage class to body for styling
  document.body.classList.add('homepage');

  // Register GSAP ScrollTrigger plugin
  gsap.registerPlugin(ScrollTrigger);

  // Color definitions
  const COLORS = {
    cream: '#FFFDF5',
    blue: '#8CC6E2'
  };

  // Check if we're on mobile
  const isMobile = window.matchMedia('(max-width: 767px)').matches;

  // Initialize all animations
  initHeroAnimations();
  initBackgroundTransitions();
  initCardAnimations();
  initCarousels();
  initDottedLineAnimations();
  initSectionHeadlineAnimations();
  initTypewriterEffect();

  /**
   * Hero Section Animations
   * - Hero text is FIXED, fades and shrinks in place
   * - Phone scrolls up from bottom to center
   */
  function initHeroAnimations() {
    const heroSection = document.querySelector('.hero-section');
    const heroContent = document.querySelector('.hero-content');
    const phoneMockup = document.querySelector('.phone-mockup-container');

    if (!heroSection || !heroContent || !phoneMockup) return;

    // Position phone to peek from bottom initially (about 1/4 visible)
    gsap.set(phoneMockup, { y: '60vh' });

    // Hero content fades and shrinks (it's position:fixed in CSS, so truly static)
    gsap.to(heroContent, {
      opacity: 0,
      scale: 0.8,
      scrollTrigger: {
        trigger: heroSection,
        start: 'top top',
        end: '+=25%', // Fade out faster
        scrub: 0.3,
      }
    });

    // Hide hero content completely after scrolling past hero section
    ScrollTrigger.create({
      trigger: heroSection,
      start: 'bottom top',
      onEnter: () => {
        heroContent.style.visibility = 'hidden';
      },
      onLeaveBack: () => {
        heroContent.style.visibility = 'visible';
      }
    });

    // Phone moves up as user scrolls
    gsap.to(phoneMockup, {
      y: '-20vh',
      scrollTrigger: {
        trigger: heroSection,
        start: 'top top',
        end: '+=100%',
        scrub: 0.5,
      }
    });
  }

  /**
   * Background Color Transitions
   * Smooth transition between cream and blue backgrounds
   * Triggers when section reaches middle of screen
   */
  function initBackgroundTransitions() {
    const sections = document.querySelectorAll('[data-bg-color]');

    sections.forEach((section) => {
      const bgColor = section.dataset.bgColor === 'cream' ? COLORS.cream : COLORS.blue;

      ScrollTrigger.create({
        trigger: section,
        start: 'top 50%', // When top of section hits middle of viewport
        end: 'bottom 50%',
        onEnter: () => gsap.to('body', { backgroundColor: bgColor, duration: 0.5 }),
        onEnterBack: () => gsap.to('body', { backgroundColor: bgColor, duration: 0.5 }),
      });
    });
  }

  /**
   * Card Stack to Spread Animations
   */
  function initCardAnimations() {
    const carousels = document.querySelectorAll('.card-carousel');

    carousels.forEach((carousel) => {
      const cards = carousel.querySelectorAll('.feature-card');
      if (cards.length === 0) return;

      // Initial stacked state - cards offset to the right
      cards.forEach((card, index) => {
        gsap.set(card, {
          x: index * 15,
          zIndex: cards.length - index,
        });
      });

      // Spread animation on scroll
      ScrollTrigger.create({
        trigger: carousel,
        start: 'top 80%',
        onEnter: () => {
          gsap.to(cards, {
            x: 0,
            duration: 0.4,
            stagger: 0.05,
            ease: 'back.out(1.5)',
            clearProps: 'zIndex'
          });
        },
        once: true // Only trigger once
      });

      // Card hover jiggle effect
      cards.forEach((card) => {
        card.addEventListener('mouseenter', () => {
          const randomRotation = (Math.random() - 0.5) * 4; // -2 to 2 degrees
          gsap.to(card, {
            rotation: randomRotation,
            y: -5,
            duration: 0.2,
            ease: 'power2.out'
          });
        });

        card.addEventListener('mouseleave', () => {
          gsap.to(card, {
            rotation: 0,
            y: 0,
            duration: 0.2,
            ease: 'power2.out'
          });
        });
      });
    });
  }

  /**
   * Carousel Navigation
   */
  function initCarousels() {
    const carouselWrappers = document.querySelectorAll('.card-carousel-wrapper');

    carouselWrappers.forEach((wrapper) => {
      const carousel = wrapper.querySelector('.card-carousel');
      const leftBtn = wrapper.querySelector('.carousel-arrow-left');
      const rightBtn = wrapper.querySelector('.carousel-arrow-right');

      if (!carousel) return;

      const cardWidth = 216; // card width + gap
      let currentIndex = 0;

      // Update arrow visibility
      function updateArrows() {
        const maxScroll = carousel.scrollWidth - carousel.clientWidth;
        const currentScroll = carousel.scrollLeft;

        if (leftBtn) {
          leftBtn.disabled = currentScroll <= 0;
        }
        if (rightBtn) {
          rightBtn.disabled = currentScroll >= maxScroll - 10;
        }
      }

      // Scroll left
      if (leftBtn) {
        leftBtn.addEventListener('click', () => {
          carousel.scrollBy({ left: -cardWidth, behavior: 'smooth' });
        });
      }

      // Scroll right
      if (rightBtn) {
        rightBtn.addEventListener('click', () => {
          carousel.scrollBy({ left: cardWidth, behavior: 'smooth' });
        });
      }

      // Update arrows on scroll
      carousel.addEventListener('scroll', updateArrows);

      // Initial arrow state
      updateArrows();
    });
  }

  /**
   * Dotted Line Draw Animation
   */
  function initDottedLineAnimations() {
    const connectors = document.querySelectorAll('.connector');

    connectors.forEach((connector) => {
      const topLine = connector.querySelector('.dotted-line.top');
      const bottomLine = connector.querySelector('.dotted-line.bottom');
      const orCircle = connector.querySelector('.or-circle');

      // Set initial state
      if (topLine) gsap.set(topLine, { scaleY: 0, transformOrigin: 'top center' });
      if (bottomLine) gsap.set(bottomLine, { scaleY: 0, transformOrigin: 'top center' });
      if (orCircle) gsap.set(orCircle, { scale: 0 });

      // Animate on scroll
      ScrollTrigger.create({
        trigger: connector,
        start: 'top 80%',
        onEnter: () => {
          const tl = gsap.timeline();

          if (topLine) {
            tl.to(topLine, { scaleY: 1, duration: 0.3, ease: 'power2.out' });
          }
          if (orCircle) {
            tl.to(orCircle, { scale: 1, duration: 0.3, ease: 'back.out(1.5)' }, '-=0.1');
          }
          if (bottomLine) {
            tl.to(bottomLine, { scaleY: 1, duration: 0.3, ease: 'power2.out' }, '-=0.1');
          }
        },
        once: true
      });
    });
  }

  /**
   * Section Headline Fade In Animation
   * Meet Poky headline fades in from below (emerging from under the cards)
   * CTA headline has simple fade in
   */
  function initSectionHeadlineAnimations() {
    // Meet Poky headline - fade in from below (larger distance)
    const meetPokyHeadline = document.querySelector('.meet-poky-section .section-headline');
    if (meetPokyHeadline) {
      gsap.set(meetPokyHeadline, { opacity: 0, y: 80 }); // Start further below

      ScrollTrigger.create({
        trigger: '.meet-poky-section',
        start: 'top 70%', // Trigger earlier
        onEnter: () => {
          gsap.to(meetPokyHeadline, {
            opacity: 1,
            y: 0,
            duration: 0.8,
            ease: 'power2.out'
          });
        },
        once: true
      });
    }

    // CTA headline - simple fade in
    const ctaHeadline = document.querySelector('.cta-section .section-headline');
    if (ctaHeadline) {
      gsap.set(ctaHeadline, { opacity: 0, y: 30 });

      ScrollTrigger.create({
        trigger: ctaHeadline,
        start: 'top 85%',
        onEnter: () => {
          gsap.to(ctaHeadline, {
            opacity: 1,
            y: 0,
            duration: 0.5,
            ease: 'power2.out'
          });
        },
        once: true
      });
    }
  }

  /**
   * Typewriter effect for "Your AI Workplace Strategist"
   */
  function initTypewriterEffect() {
    const textElement = document.querySelector('.meet-poky-section .typewriter-text');
    const cursorElement = document.querySelector('.meet-poky-section .typing-icon');

    if (!textElement || !cursorElement) return;

    const text = "Your AI Workplace Strategist";
    let hasTyped = false;

    ScrollTrigger.create({
      trigger: '.meet-poky-section .section-subhead',
      start: 'top 60%', // When subhead approaches middle of screen
      onEnter: () => {
        if (hasTyped) return;
        hasTyped = true;

        // Show cursor with pulsing animation
        cursorElement.classList.add('visible');

        let index = 0;
        const typingSpeed = 50; // ms per character

        function typeNext() {
          if (index < text.length) {
            textElement.textContent += text[index];
            index++;

            // Vary speed slightly for natural feel
            const delay = text[index - 1] === ' ' ? typingSpeed * 0.5 : typingSpeed;
            setTimeout(typeNext, delay);
          } else {
            // Typing complete - make cursor static
            cursorElement.classList.remove('visible');
            cursorElement.classList.add('static');
          }
        }

        // Start typing after a brief delay
        setTimeout(typeNext, 300);
      },
      once: true
    });
  }

  /**
   * Refresh ScrollTrigger on window resize
   */
  let resizeTimeout;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(() => {
      ScrollTrigger.refresh();
    }, 250);
  });
});
