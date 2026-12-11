// Hoạt ảnh: bản sao ảnh sản phẩm bay theo đường cong tới biểu tượng giỏ hàng trên menu
export function flyToCart(sourceEl) {
  const target = document.querySelector('[data-cart-target]');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!sourceEl || !target || reduce) return bump(target);

  const s = sourceEl.getBoundingClientRect();
  const t = target.getBoundingClientRect();
  const ghost = document.createElement('img');
  ghost.src = sourceEl.currentSrc || sourceEl.src;
  Object.assign(ghost.style, {
    position: 'fixed', left: `${s.left}px`, top: `${s.top}px`, width: `${s.width}px`, height: `${s.height}px`,
    objectFit: 'cover', borderRadius: '16px', zIndex: 9999, pointerEvents: 'none',
    boxShadow: '0 14px 34px rgba(15,23,42,.28)',
  });
  document.body.appendChild(ghost);

  const dx = t.left + t.width / 2 - (s.left + s.width / 2);
  const dy = t.top + t.height / 2 - (s.top + s.height / 2);
  const anim = ghost.animate(
    [
      { transform: 'translate(0, 0) scale(1)', opacity: 1, offset: 0 },
      { transform: `translate(${dx * 0.3}px, ${dy * 0.65}px) scale(0.5)`, opacity: 0.95, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.08)`, opacity: 0.35, offset: 1 },
    ],
    { duration: 800, easing: 'cubic-bezier(0.45, 0.05, 0.55, 0.95)' },
  );
  anim.onfinish = () => { ghost.remove(); bump(target); };
  anim.oncancel = () => ghost.remove();
}

function bump(el) {
  if (!el) return;
  el.classList.remove('animate-bump');
  void el.offsetWidth; // khởi động lại animation nếu đang chạy
  el.classList.add('animate-bump');
  setTimeout(() => el.classList.remove('animate-bump'), 600);
}