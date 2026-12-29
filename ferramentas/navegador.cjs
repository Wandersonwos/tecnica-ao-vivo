// Abre o app num Chromium, analisa um vídeo como se fosse o usuário e mostra o resumo e as falas.
// Precisa de `npm start` rodando em outro terminal e do Playwright (npm i -g playwright).
// uso: node ferramentas/navegador.cjs video id-do-exercicio prefixo-de-saida [largura altura]
const {chromium}=require('playwright');const [,,file,ex,out,w=412,h=915]=process.argv;
(async()=>{const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
const c=await b.newContext({viewport:{width:+w,height:+h},deviceScaleFactor:1,locale:'pt-BR'});const p=await c.newPage();
const ext=[];p.on('request',r=>{if(!r.url().startsWith('http://localhost')&&!/^(blob|data):/.test(r.url()))ext.push(r.url()+' '+(r.failure()?.errorText??''))});
p.on('requestfailed',r=>console.log('BLOQUEADO/FALHA',r.url().slice(0,80),r.failure().errorText));
p.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.type(),m.text().slice(0,220))});p.on('pageerror',e=>console.log('PAGEERR',e.message));
await p.addInitScript(()=>{window.__said=[];if(window.speechSynthesis){speechSynthesis.speak=u=>__said.push(u.text)}
 const o=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){this.playbackRate=+(new URLSearchParams(location.search).get('rate')||1);return o.call(this)}});
await p.goto('http://localhost:8080/?rate=0.6');await p.waitForSelector('#lista-exercicios input');
await p.screenshot({path:out+'-home.png',fullPage:true});
await p.check(`input[value=${ex}]`);if(!process.env.ND)await p.click('#inicio [data-diag]');await p.setInputFiles('#arquivo',file);
let shot=0;for(let i=0;i<400;i++){await p.waitForTimeout(500);const s=await p.evaluate(()=>[document.body.dataset.screen,document.querySelector('#contagem').textContent,document.querySelector('#diag-estado').textContent,document.querySelector('#recado').textContent]);
 if(i%20==0)console.log(s.join(' | '));if(s[1]=='1'&&!shot){shot=1;await p.screenshot({path:out+'-diag.png'});if(!process.env.ND)await p.click('#diag-fechar');await p.waitForTimeout(400);await p.screenshot({path:out+'-live.png'});}
 if(s[0]=='resumo')break;}
await p.screenshot({path:out+'-resumo.png',fullPage:true});
console.log(await p.innerText('#resumo'));console.log('FALAS',await p.evaluate(()=>__said));console.log('PEDIDOS EXTERNOS',ext);
await p.click('#voltar');await p.click('#inicio [data-diag]');
const [d]=await Promise.all([p.waitForEvent('download'),(async()=>{await p.click('text=Testar e exportar');await p.click('#exportar')})()]);await d.saveAs(out+'.csv');
await b.close()})().catch(e=>{console.error(e);process.exit(1)});
