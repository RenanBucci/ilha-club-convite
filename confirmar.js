(() => {
  const section = document.getElementById('confirmar');
  const currentUrl = new URL(window.location.href);
  const confirmationUrl = new URL(currentUrl);
  confirmationUrl.searchParams.set('secao', 'confirmar');
  confirmationUrl.hash = '';

  document.querySelectorAll('a[data-section="confirmar"]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey ||
          event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const url = new URL(window.location.href);
      url.searchParams.set('secao', 'confirmar');
      url.hash = '';
      if (url.href !== window.location.href) history.pushState(null, '', url);
      section.scrollIntoView();
    });
  });

  const legacyLink = currentUrl.hash === '#confirmar';
  if (legacyLink || (!currentUrl.hash && currentUrl.searchParams.get('secao') === 'confirmar')) {
    if (legacyLink) history.replaceState(history.state, '', confirmationUrl);
    const openSection = () => section.scrollIntoView({ behavior: 'instant' });
    if (document.readyState === 'complete') openSection();
    else window.addEventListener('load', openSection, { once: true });
  }
})();
