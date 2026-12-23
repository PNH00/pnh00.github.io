// EN/VI switcher. English is the default; Vietnamese only when the visitor picks it
// (remembered in localStorage) or opens the page with #vi.
(function(){
  document.documentElement.classList.add('js');
  var KEY='siteLang';
  var saved=null; try{ saved=localStorage.getItem(KEY); }catch(e){}
  var hash=(location.hash||'').replace('#','');
  var lang=(hash==='vi'||hash==='en') ? hash : (saved==='vi' ? 'vi' : 'en');
  function set(l, remember){
    lang=l;
    if(remember){ try{ localStorage.setItem(KEY,l); }catch(e){} }
    document.documentElement.lang=l;
    document.querySelectorAll('[data-lang]').forEach(function(el){ el.classList.toggle('on', el.getAttribute('data-lang')===l); });
    document.querySelectorAll('[data-set]').forEach(function(b){ b.classList.toggle('on', b.getAttribute('data-set')===l); });
  }
  document.addEventListener('DOMContentLoaded',function(){
    document.querySelectorAll('[data-set]').forEach(function(b){ b.addEventListener('click',function(){ set(b.getAttribute('data-set'), true); }); });
    set(lang, false);
  });
})();
