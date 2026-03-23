/**
 * ReshamRachna — Main Entry Point
 */
import { initCursor }   from './cursor.js';
import { initCart }     from './cart.js';
import { initShop }     from './shop.js';
import { initAuth }     from './auth.js';
import { initCheckout, openCheckout, downloadInvoice } from './checkout.js';

document.addEventListener('DOMContentLoaded', () => {
  initCursor();
  initAuth();
  initCart();
  initShop().then(() => { window.__shopReady = true; });
  initCheckout();

  // Expose invoice download globally (called from checkout success button)
  window.__downloadInvoice = downloadInvoice;

  // Checkout button in cart — requires login
  document.getElementById('checkout-btn')?.addEventListener('click', () => {
    import('./store.js').then(({ auth }) => {
      if (!auth.isAuth) {
        import('./cart.js').then(m => m.closeCart());
        window.__shop?.showToast('Please sign in to checkout', '🔒');
        setTimeout(() => window.__auth?.openModal('login'), 400);
        return;
      }
      import('./cart.js').then(m => m.closeCart());
      openCheckout();
    });
  });

  console.log('%cReshamRachna ✦', 'color:#D4A853;font-size:16px;font-family:serif;font-weight:bold');
});
