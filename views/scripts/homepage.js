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
  initConnectorAnimations();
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

    // Phone initial position is set in CSS to prevent flicker

    // Hero content animations (desktop only to avoid sticky scrolling on mobile)
    if (!isMobile) {
      // Hero content fades and shrinks (it's position:fixed in CSS, so truly static)
      gsap.to(heroContent, {
        opacity: 0,
        scale: 0.8,
        scrollTrigger: {
          trigger: heroSection,
          start: 'top top',
          end: '+=25%',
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
    } else {
      // On mobile: fade out hero content smoothly when scrolling starts
      ScrollTrigger.create({
        trigger: heroSection,
        start: 'top top-=50',
        onEnter: () => {
          heroContent.style.opacity = '0';
          heroContent.style.visibility = 'hidden';
        },
        onLeaveBack: () => {
          heroContent.style.opacity = '1';
          heroContent.style.visibility = 'visible';
        }
      });
    }

    // Phone moves up as user scrolls (desktop only)
    // On mobile, keep phone static to avoid sticky scrolling issues
    if (!isMobile) {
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
   * Cards start as a TRUE tight stack (like a deck of cards) and spread out on scroll
   */
  function initCardAnimations() {
    const carousels = document.querySelectorAll('.card-carousel');

    carousels.forEach((carousel) => {
      const cards = carousel.querySelectorAll('.feature-card');
      if (cards.length === 0) return;

      // Get card dimensions
      const cardWidth = cards[0].offsetWidth;
      const edgeVisible = 8; // Pixels of colored edge visible per card in stack
      const spreadGap = 20; // Spacing between spread cards

      // Initial stacked state - all cards stack on top of card 0
      // Card 0 stays at x=0, others move LEFT to stack behind it
      cards.forEach((card, index) => {
        if (index === 0) {
          // First card stays in place
          gsap.set(card, {
            x: 0,
            zIndex: cards.length,
          });
        } else {
          // Other cards: calculate position to stack behind card 0
          // They need to move left by their natural flex position, then add small offset for edge
          const naturalPosition = index * cardWidth; // Where flex puts this card
          const stackPosition = index * edgeVisible; // Where we want the edge to show
          const moveAmount = -(naturalPosition - stackPosition);

          gsap.set(card, {
            x: moveAmount,
            zIndex: cards.length - index,
          });
        }
      });

      // Spread animation on scroll
      ScrollTrigger.create({
        trigger: carousel,
        start: 'top 75%',
        onEnter: () => {
          // Spread cards out with spacing
          cards.forEach((card, index) => {
            // Target position: natural flex position + gap offset
            // Card 0: x = 0 (stays in place)
            // Card 1: x = spreadGap (small gap from natural position)
            // Card 2: x = spreadGap * 2, etc.
            const spreadOffset = index * spreadGap;

            gsap.to(card, {
              x: spreadOffset,
              duration: 0.5,
              delay: index * 0.06, // Stagger
              ease: 'back.out(1.4)', // Bounce/overshoot effect
              onComplete: () => {
                if (index === cards.length - 1) {
                  // Mark carousel as spread after last card animates
                  carousel.classList.add('spread');
                  // Clear z-index after spread
                  cards.forEach(c => gsap.set(c, { clearProps: 'zIndex' }));
                }
              }
            });
          });
        },
        once: true // Only trigger once
      });

      // Card hover jiggle effect
      cards.forEach((card, index) => {
        card.addEventListener('mouseenter', () => {
          // Only jiggle if carousel has spread
          if (!carousel.classList.contains('spread')) return;

          // Alternate rotation direction for variety
          const rotationDirection = index % 2 === 0 ? 1 : -1;
          gsap.to(card, {
            rotation: 2 * rotationDirection,
            y: -8,
            scale: 1.02,
            duration: 0.2,
            ease: 'power2.out'
          });
        });

        card.addEventListener('mouseleave', () => {
          gsap.to(card, {
            rotation: 0,
            y: 0,
            scale: 1,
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
      const leftBtn = wrapper.querySelector('.carousel-nav-left');
      const rightBtn = wrapper.querySelector('.carousel-nav-right');
      const cards = carousel ? carousel.querySelectorAll('.feature-card') : [];

      if (!carousel || cards.length === 0) return;

      // Calculate actual card width + gap from DOM
      const getCardStep = () => {
        if (cards.length < 2) return cards[0].offsetWidth + 20;
        // Get the distance between first two cards after spread
        const card0Rect = cards[0].getBoundingClientRect();
        const card1Rect = cards[1].getBoundingClientRect();
        return card1Rect.left - card0Rect.left;
      };

      // Update arrow visibility based on scroll position
      function updateArrows() {
        const maxScroll = carousel.scrollWidth - carousel.clientWidth;
        const currentScroll = carousel.scrollLeft;
        const nav = wrapper.querySelector('.carousel-nav');

        // Hide entire nav if no scrolling is needed (large screens)
        if (nav) {
          nav.style.display = maxScroll <= 10 ? 'none' : 'inline-flex';
        }

        // Left arrow: hidden when at start
        if (leftBtn) {
          leftBtn.disabled = currentScroll <= 5;
        }
        // Right arrow: hidden when at end
        if (rightBtn) {
          rightBtn.disabled = currentScroll >= maxScroll - 5;
        }
      }

      // Scroll left
      if (leftBtn) {
        leftBtn.addEventListener('click', () => {
          const step = getCardStep();
          carousel.scrollBy({ left: -step, behavior: 'smooth' });
        });
      }

      // Scroll right
      if (rightBtn) {
        rightBtn.addEventListener('click', () => {
          const step = getCardStep();
          carousel.scrollBy({ left: step, behavior: 'smooth' });
        });
      }

      // Update arrows on scroll
      carousel.addEventListener('scroll', updateArrows);

      // Update arrows on resize (for when screen changes size)
      window.addEventListener('resize', () => {
        setTimeout(updateArrows, 100);
      });

      // Initial arrow state (delay to ensure layout is ready)
      setTimeout(updateArrows, 200);
      // Also update after animations complete
      setTimeout(updateArrows, 1000);
    });
  }

  /**
   * Or Circle and AI Drives Pill Animation
   */
  function initConnectorAnimations() {
    const connectors = document.querySelectorAll('.connector');

    connectors.forEach((connector) => {
      const orCircle = connector.querySelector('.or-circle');

      // Find the AI Drives pill (next card-row-container's pill-badge)
      const nextSection = connector.nextElementSibling;
      const aiDrivesPill = nextSection ? nextSection.querySelector('.pill-badge') : null;

      // Set initial state
      if (orCircle) gsap.set(orCircle, { scale: 0, opacity: 0 });
      if (aiDrivesPill) gsap.set(aiDrivesPill, { scale: 0, opacity: 0 });

      // Animate on scroll - triggered when "or" becomes visible
      ScrollTrigger.create({
        trigger: orCircle,
        start: 'top 85%',
        onEnter: () => {
          const tl = gsap.timeline();

          // 1. "or" circle pops in
          if (orCircle) {
            tl.to(orCircle, { scale: 1, opacity: 1, duration: 0.3, ease: 'back.out(1.5)' });
          }

          // 2. AI Drives pill pops in
          if (aiDrivesPill) {
            tl.to(aiDrivesPill, { scale: 1, opacity: 1, duration: 0.3, ease: 'back.out(1.5)' }, '-=0.1');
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
