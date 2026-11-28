// Simple EN/VI switcher: elements with data-lang="en|vi"; buttons with data-set="en|vi".
(function(){
  document.documentElement.classList.add('js');
  var saved = null; try{ saved = localStorage.getItem('lang'); }catch(e){}
  var hash = (location.hash||'').replace('#','');
  var lang = (hash==='vi'||hash==='en') ? hash : (saved || ((navigator.language||'').toLowerCase().indexOf('vi')===0 ? 'vi' : 'en'));
  function set(l){
    lang=l; try{ localStorage.setItem('lang',l); }catch(e){}
    document.documentElement.lang=l;
    document.querySelectorAll('[data-lang]').forEach(function(el){ el.classList.toggle('on', el.getAttribute('data-lang')===l); });
    document.querySelectorAll('[data-set]').forEach(function(b){ b.classList.toggle('on', b.getAttribute('data-set')===l); });
  }
  document.addEventListener('DOMContentLoaded',function(){
    document.querySelectorAll('[data-set]').forEach(function(b){ b.addEventListener('click',function(){ set(b.getAttribute('data-set')); }); });
    set(lang);
  });
})();
