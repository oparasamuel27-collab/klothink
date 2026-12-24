const STORAGE_KEYS = {
  cart: 'klothink_cart',
  users: 'klothink_users',
  session: 'klothink_session',
};

function readStorage(key, fallback = []) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch (_) {
    return fallback;
  }
}

function writeStorage(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function showToast(message) {
  let toast = document.querySelector('.site-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'site-toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('visible'), 2600);
}

function getCart() {
  return readStorage(STORAGE_KEYS.cart, []);
}

function saveCart(cart) {
  writeStorage(STORAGE_KEYS.cart, cart);
  updateCartCount();
}

function updateCartCount() {
  const count = getCart().reduce((total, item) => total + item.quantity, 0);
  document.querySelectorAll('.cart-count').forEach((element) => {
    element.textContent = count;
  });
  document.querySelectorAll('.cart-button, .cart-icon').forEach((element) => {
    element.setAttribute('aria-label', `Cart with ${count} item${count === 1 ? '' : 's'}`);
  });
}

function productFromCard(card) {
  const name = card.querySelector('h3')?.textContent.trim();
  const priceText = card.querySelector('.meta strong, p')?.textContent || '$0';
  const price = Number(priceText.replace(/[^0-9.]/g, '')) || 0;
  const image = card.querySelector('img')?.getAttribute('src') || '';
  const link = card.querySelector('a')?.getAttribute('href') || 'product-page.html';
  return name ? { id: name, name, price, image, link, quantity: 1 } : null;
}

function addToCart(product, openCart = false) {
  const cart = getCart();
  const existing = cart.find((item) => item.id === product.id);
  if (existing) existing.quantity += 1;
  else cart.push({ ...product, quantity: 1 });
  saveCart(cart);
  showToast(`${product.name} added to cart`);
  if (openCart) window.location.href = 'add-to-cart.html';
}

function setupCart() {
  document.querySelectorAll('.nav-right').forEach((navRight) => {
    if (!navRight.querySelector('.cart-button')) {
      const cartButton = document.createElement('button');
      cartButton.className = 'cart-button';
      cartButton.type = 'button';
      cartButton.setAttribute('aria-label', 'Open shopping cart');
      cartButton.innerHTML = '<i class="fa-solid fa-bag-shopping" aria-hidden="true"></i><span class="cart-count">0</span>';
      navRight.prepend(cartButton);
    }
  });

  document.querySelectorAll('.mini-cart').forEach((button) => {
    button.type = 'button';
    button.setAttribute('aria-label', 'Add item to cart');
    button.title = 'Add to cart';
  });

  updateCartCount();

  document.querySelectorAll('.cart-button').forEach((button) => {
    button.addEventListener('click', () => {
      window.location.href = 'add-to-cart.html';
    });
  });

  document.querySelectorAll('.mini-cart, .cart-icon').forEach((button) => {
    button.style.cursor = 'pointer';
    button.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      const card = button.closest('.product-card') || button.closest('article');
      const detailName = document.querySelector('.product-info h1')?.textContent.trim();
      const detailPrice = document.querySelector('.price')?.textContent;
      const detailImage = document.querySelector('.main-image img')?.getAttribute('src');

      let product;
      if (card) product = productFromCard(card);
      else if (detailName) {
        product = {
          id: detailName,
          name: detailName,
          price: Number((detailPrice || '$0').replace(/[^0-9.]/g, '')) || 0,
          image: detailImage || '',
          link: window.location.pathname.split('/').pop() || 'product-detail-page.html',
          quantity: 1,
        };
      }
      if (product) addToCart(product, button.classList.contains('cart-icon'));
    });
  });

  document.querySelectorAll('.buy-btn').forEach((button) => {
    button.addEventListener('click', () => {
      const name = document.querySelector('.product-info h1')?.textContent.trim();
      const priceText = document.querySelector('.price')?.textContent || '$0';
      const image = document.querySelector('.main-image img')?.getAttribute('src') || '';
      if (!name) return;
      addToCart({ id: name, name, price: Number(priceText.replace(/[^0-9.]/g, '')) || 0, image, link: window.location.pathname.split('/').pop(), quantity: 1 }, true);
    });
  });
}

async function passwordHash(password) {
  const bytes = new TextEncoder().encode(password);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function setAuthMessage(message, success = false) {
  const element = document.getElementById('error-message');
  if (!element) return;
  element.textContent = message;
  element.classList.toggle('success', success);
}

function setupAuth() {
  const signupForm = document.getElementById('signup-form');
  if (signupForm) {
    signupForm.addEventListener('submit', async (event) => {
      event.preventEvent?.();
      event.preventDefault();
      const firstName = document.getElementById('firstname-input')?.value.trim() || '';
      const email = document.getElementById('email-input')?.value.trim().toLowerCase() || '';
      const password = document.getElementById('password-input')?.value || '';
      const confirmPassword = document.getElementById('confirm-password-input')?.value || '';

      if (!firstName || !email || !password || !confirmPassword) {
        setAuthMessage('Please fill in all fields.');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setAuthMessage('Please enter a valid email address.');
        return;
      }
      if (password.length < 8) {
        setAuthMessage('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setAuthMessage('Passwords do not match.');
        return;
      }

      const users = readStorage(STORAGE_KEYS.users, []);
      if (users.some((user) => user.email === email)) {
        setAuthMessage('An account with this email already exists.');
        return;
      }
      users.push({ firstName, email, passwordHash: await passwordHash(password) });
      writeStorage(STORAGE_KEYS.users, users);
      setAuthMessage('Account created successfully! Redirecting to login...', true);
      signupForm.reset();
      setTimeout(() => { window.location.href = 'login.html'; }, 1200);
    });
  }

  const loginForm = document.getElementById('login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const email = document.getElementById('email-input')?.value.trim().toLowerCase() || '';
      const password = document.getElementById('password-input')?.value || '';
      if (!email || !password) {
        setAuthMessage('Please enter your email and password.');
        return;
      }
      const users = readStorage(STORAGE_KEYS.users, []);
      const user = users.find((account) => account.email === email);
      if (!user || user.passwordHash !== await passwordHash(password)) {
        setAuthMessage('Email or password is incorrect.');
        return;
      }
      writeStorage(STORAGE_KEYS.session, { firstName: user.firstName, email: user.email });
      setAuthMessage(`Welcome back, ${user.firstName}!`, true);
      setTimeout(() => { window.location.href = 'index.html'; }, 700);
    });
  }

  const forgotForm = document.getElementById('forgot-form') || document.getElementById('form');
  if (forgotForm) {
    forgotForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const email = forgotForm.querySelector('[type="email"]')?.value.trim().toLowerCase() || '';
      const password = forgotForm.querySelector('[type="password"]')?.value || '';
      if (!email) {
        showToast('Enter the email for your account');
        return;
      }
      if (password && password.length < 8) {
        showToast('The new password must be at least 8 characters');
        return;
      }
      const users = readStorage(STORAGE_KEYS.users, []);
      const user = users.find((account) => account.email === email);
      if (!user || !password) {
        showToast(password ? 'No account found for that email' : 'Password reset instructions are ready');
        return;
      }
      user.passwordHash = await passwordHash(password);
      writeStorage(STORAGE_KEYS.users, users);
      showToast('Password updated successfully');
      setTimeout(() => { window.location.href = 'login.html'; }, 900);
    });
  }
}

const FAQ_ANSWERS = {
  refund: 'Please contact support within 30 days of delivery. Refunds are returned to the original payment method.',
  return: 'Unused items with original tags can be returned within 30 days of delivery.',
  shipping: 'Standard shipping usually takes 3–5 business days. Express options are available at checkout.',
  international: 'Yes, international delivery is available in supported regions. Available locations appear at checkout.',
  loyalty: 'Klothink members receive early access, seasonal offers, and member-only promotions.',
  track: 'Tracking information is included in the shipping confirmation sent after your order dispatches.',
  store: 'This prototype does not represent live store inventory. Please use the online collection for purchases.',
  support: 'Email support@klothink.com or call +1 (555) 123-4567 for help.',
  styling: 'Our support team can help with sizing, styling, and outfit recommendations.',
  eco: 'We prioritize responsible materials and partners while continuing to improve our practices.',
  exchange: 'Size exchanges are available within the standard 30-day return window.',
};

function setupFaq() {
  document.querySelectorAll('.faq-item').forEach((item) => {
    const heading = item.querySelector('h4, .q, .faq-question');
    if (!heading) return;
    heading.setAttribute('tabindex', '0');
    heading.setAttribute('role', 'button');

    let answer = item.querySelector('.faq-answer');
    if (!answer) {
      answer = document.createElement('p');
      answer.className = 'faq-answer';
      const text = heading.textContent.toLowerCase();
      if (text.includes('refund')) answer.textContent = FAQ_ANSWERS.refund;
      else if (text.includes('return')) answer.textContent = FAQ_ANSWERS.return;
      else if (text.includes('shipping') || text.includes('deliver')) answer.textContent = text.includes('international') ? FAQ_ANSWERS.international : FAQ_ANSWERS.shipping;
      else if (text.includes('loyalty') || text.includes('member')) answer.textContent = FAQ_ANSWERS.loyalty;
      else if (text.includes('track') || text.includes('order')) answer.textContent = FAQ_ANSWERS.track;
      else if (text.includes('store')) answer.textContent = FAQ_ANSWERS.store;
      else if (text.includes('support') || text.includes('contact')) answer.textContent = FAQ_ANSWERS.support;
      else if (text.includes('styling') || text.includes('size') || text.includes('exchange')) answer.textContent = text.includes('exchange') ? FAQ_ANSWERS.exchange : text.includes('styling') ? FAQ_ANSWERS.styling : FAQ_ANSWERS.exchange;
      else if (text.includes('eco')) answer.textContent = FAQ_ANSWERS.eco;
      else answer.textContent = 'Our team is available 24/7 to help with this topic. Contact support for more details.';
      item.appendChild(answer);
    }

    const toggle = () => {
      const isOpen = item.classList.toggle('open');
      heading.setAttribute('aria-expanded', String(isOpen));
      const marker = item.querySelector('.faq-plus, .faq-item > span:last-child');
      if (marker) marker.textContent = isOpen ? '−' : '+';
    };
    item.addEventListener('click', toggle);
    heading.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        toggle();
      }
    });
  });
}

function setupReviewSlider() {
  document.querySelectorAll('.slider-nav').forEach((navigation) => {
    const cards = navigation.parentElement.querySelectorAll('.review-card');
    if (!cards.length) return;
    let index = 0;
    const buttons = navigation.querySelectorAll('button');
    if (buttons[0]) buttons[0].addEventListener('click', () => { index = (index - 1 + cards.length) % cards.length; cards[index].scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }); });
    if (buttons[1]) buttons[1].addEventListener('click', () => { index = (index + 1) % cards.length; cards[index].scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }); });
  });
}

function setupSelectors() {
  document.querySelectorAll('.size-pill, .swatch').forEach((element) => {
    element.setAttribute('role', 'button');
    element.setAttribute('tabindex', '0');
    element.addEventListener('click', () => {
      const siblings = element.parentElement.querySelectorAll('.size-pill, .swatch');
      siblings.forEach((sibling) => sibling.classList.remove('selected'));
      element.classList.add('selected');
    });
  });
}

function setupFormsAndLinks() {
  document.querySelectorAll('.newsletter, .brand-box form').forEach((form) => {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const input = form.querySelector('input[type="email"]');
      if (!input?.value.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim())) {
        showToast('Enter a valid email address');
        return;
      }
      showToast('You are subscribed to Klothink updates');
      form.reset();
    });
  });

  document.querySelectorAll('a[href="#"], a[href="faq.html"], a[href="shipping.html"], a[href="privacy.html"], a[href="accessories.html"]').forEach((link) => {
    const text = link.textContent.trim().toLower();
    if (link.getAttribute('href') === '#') {
      link.addEventListener('click', (event) => {
        event.preventDefault();
        if (link.closest('.socials') || link.closest('.social-icons')) showToast('Social profile links are coming soon');
        else if (text.includes('faq')) document.querySelector('.faq, .faq-section')?.scrollIntoView({ behavior: 'smooth' });
        else if (text.includes('product')) window.location.href = 'product-page.html';
        else if (text.includes('support')) window.location.href = 'support-page.html';
        else if (text.includes('home')) window.location.href = 'index.html';
      });
    } else {
      link.addEventListener('click', (event) => {
        event.preventDefault();
        window.location.href = text.includes('accessor') ? 'product-page.html' : 'support-page.html';
      });
    }
  });

  document.querySelectorAll('.inline-btn').forEach((button) => {
    button.addEventListener('click', () => {
      const office = button.closest('.office-card')?.querySelector('h3')?.textContent || 'Klothink';
      if (button.textContent.includes('Call')) window.location.href = 'tel:+15551234567';
      else showToast(`Direct support for ${office} opened`);
    });
  });

  document.querySelectorAll('.ghost-btn').forEach((button) => {
    button.addEventListener('click', () => {
      const policy = button.closest('.policy-section')?.querySelector('.info-grid');
      if (policy) {
        policy.scrollIntoView({ behavior: 'smooth', block: 'center' });
        policy.classList.toggle('highlighted');
      }
    });
  });

  document.querySelectorAll('.pager-btn').forEach((button, index) => {
    button.addEventListener('click', () => {
      const grids = button.closest('main')?.querySelectorAll('.product-grid') || [];
      const activeGrid = button.closest('.collection-block')?.querySelector('.product-grid') || grids[0];
      activeGrid?.scrollBy({ left: index === 0 ? -320 : 320, behavior: 'smooth' });
    });
  });

  document.querySelectorAll('.testimonial-grid').forEach((grid) => {
    grid.style.scrollBehavior = 'smooth';
  });
}

function setupCartPage() {
  const container = document.getElementById('cart-page-items');
  if (!container) return;

  function render() {
    const cart = getCart();
    if (!cart.length) {
      container.innerHTML = '<div class="empty-cart"><h2>Your cart is empty</h2><p>Discover something you’ll love.</p><a class="auth-submit" href="product-page.html">Continue shopping</a></div>';
      const summary = document.querySelector('.cart-summary');
      if (summary) summary.style.display = 'none';
      return;
    }

    container.innerHTML = cart.map((item, index) => `
      <article class="cart-line" data-index="${index}">
        <a href="${item.link}"><img src="${item.image}" alt="${item.name}"></a>
        <div class="cart-line-info"><h3>${item.name}</h3><strong>$${item.price.toFixed(2)}</strong></div>
        <div class="quantity-control">
          <button type="button" data-action="decrease" aria-label="Decrease quantity">−</button>
          <span>${item.quantity}</span>
          <button type="button" data-action="increase" aria-label="Increase quantity">+</button>
        </div>
        <button type="button" class="remove-cart-item" data-action="remove" aria-label="Remove ${item.name}">Remove</button>
      </article>
    `).join('');

    const subtotal = cart.reduce((total, item) => total + item.price * item.quantity, 0);
    const shipping = subtotal >= 50 ? 0 : 7.99;
    document.querySelector('[data-cart-subtotal]').textContent = `$${subtotal.toFixed(2)}`;
    document.querySelector('[data-cart-shipping]').textContent = shipping ? `$${shipping.toFixed(2)}` : 'Free';
    document.querySelector('[data-cart-total]').textContent = `$${(subtotal + shipping).toFixed(2)}`;
  }

  container.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const line = button.closest('.cart-line');
    const cart = getCart();
    const index = Number(line.dataset.index);
    if (button.dataset.action === 'increase') cart[index].quantity += 1;
    if (button.dataset.action === 'decrease') {
      cart[index].quantity -= 1;
      if (cart[index].quantity < 1) cart.splice(index, 1);
    }
    if (button.dataset.action === 'remove') cart.splice(index, 1);
    saveCart(cart);
    render();
  });

  render();

  const checkoutForm = document.getElementById('checkout-form');
  checkoutForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!getCart().length) {
      showToast('Your cart is empty');
      return;
    }
    const requiredValid = [...checkoutForm.querySelectorAll('[required]')].every((field) => field.value.trim());
    if (!requiredValid) {
      showToast('Complete all required checkout fields');
      return;
    }
    const orderNumber = `KT-${Date.now().toString().slice(-8)}`;
    writeStorage(STORAGE_KEYS.cart, []);
    updateCartCount();
    container.innerHTML = `<div class="order-success"><span>✓</span><h2>Order confirmed</h2><p>Order ${orderNumber} has been placed.</p><a class="auth-submit" href="index.html">Back to home</a></div>`;
    document.querySelector('.cart-summary')?.remove();
  });
}

const testimonialButton = [...document.querySelectorAll('.btn')].find((button) => button.textContent.includes('Testimonials'));
testimonialButton?.addEventListener('click', () => document.querySelector('.testimonials')?.scrollIntoView({ behavior: 'smooth' }));

const session = readStorage(STORAGE_KEYS.session, null);
const loginLink = document.querySelector('.login-btn');
if (loginLink) {
  if (session?.firstName) {
    loginLink.textContent = `Hi, ${session.firstName}`;
    loginLink.href = '#';
    loginLink.addEventListener('click', (event) => {
      event.preventDefault();
      writeStorage(STORAGE_KEYS.session, null);
      showToast('You have been logged out');
      loginLink.textContent = 'Log In';
      loginLink.href = 'login.html';
    });
  } else {
    loginLink.textContent = 'Log In';
  }
}

setupCart();
setupAuth();
setupFaq();
setupReviewSlider();
setupSelectors();
setupFormsAndLinks();
setupCartPage();
