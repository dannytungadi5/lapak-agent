// EN/ID toggle: every element with data-id carries its Indonesian text; the
// original (English) markup is kept in data-en and restored on toggle.
(function () {
  var els = document.querySelectorAll('[data-id]');
  els.forEach(function (el) { el.dataset.en = el.innerHTML; });
  function apply(lang) {
    els.forEach(function (el) { el.innerHTML = lang === 'id' ? el.getAttribute('data-id') : el.dataset.en; });
    document.documentElement.lang = lang;
    var b = document.getElementById('langBtn');
    if (b) b.textContent = lang === 'id' ? 'EN' : 'ID';
    try { localStorage.setItem('lapak-lang', lang); } catch (e) {}
  }
  var saved = 'en';
  try { saved = localStorage.getItem('lapak-lang') || 'en'; } catch (e) {}
  window.setLang = apply;
  var btn = document.getElementById('langBtn');
  if (btn) btn.addEventListener('click', function () { apply(document.documentElement.lang === 'id' ? 'en' : 'id'); });
  if (saved === 'id') apply('id');
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach(function (el) { io.observe(el); });
})();
