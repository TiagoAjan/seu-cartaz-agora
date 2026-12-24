'use client';
import {useState} from 'react';
import { ArrowDownToLine, Building2, Copy, FileArchive, Files, FolderOpen, Images, Pencil, Plus, Printer, Search, Sparkles, Star, Tags, Trash2, UserRound } from 'lucide-react';
import {Button, CanvasPreview, Check, Empty, Field, IconButton, ImageInput, Modal, PageHeading, ProductThumb, Select, TemplateCard, imageData} from './ui';
import {storeOptions} from './catalog';
import {builtins,campaignStatus,dateLabel,empty,event,fonts,id,now,normalized,posterFromProduct,sample,splashes} from '@/lib/model.mjs';
import {download} from '@/lib/graphic.mjs';
import {a4Artwork,artworkInfo,artworkStart,officialTemplates} from '@/lib/template-art.mjs';
import {readArtwork} from '@/lib/artwork-upload.mjs';

const cfg={width:210,height:255,unit:'mm',dynamic:'Preço único'};
const templateCategories=['Todos','Ofertas gerais','Hortifrúti','Açougue','Padaria','Bebidas','Mercearia','Datas especiais','Outros'];
function templateCategory(template) {
  const name=(template.name+' '+(template.theme||'')).toLocaleLowerCase('pt-BR');
  if(/hort|fruta|verdura|legume/.test(name))return 'Hortifrúti';
  if(/açougue|carne|churrasco|peixe|frios/.test(name))return 'Açougue';
  if(/padaria|café|caf[eé]/.test(name))return 'Padaria';
  if(/bebida|cerveja|vinho/.test(name))return 'Bebidas';
  if(/mercearia|cesta|arroz|massa|limpeza|pet shop/.test(name))return 'Mercearia';
  if(/natal|ano novo|black|junina|s[aã]o jo[aã]o|p[aá]scoa/.test(name))return 'Datas especiais';
  if(/oferta|promo|pre[cç]o|economia|feir[aã]o|combos/.test(name))return 'Ofertas gerais';
  return 'Outros';
}
async function inlineBackupAssets(value) {
  if(typeof value==='string'&&value.startsWith('/api/workspace?asset=')) {
    const response=await fetch(value,{credentials:'same-origin'});
    if(!response.ok)throw Error('Não foi possível incluir uma imagem no backup. Entre novamente e tente de novo.');
    const blob=await response.blob();
    return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Não foi possível ler uma imagem do backup.'));reader.readAsDataURL(blob);});
  }
  if(Array.isArray(value)){const items=[];for(const item of value)items.push(await inlineBackupAssets(item));return items;}
  if(value&&typeof value==='object'){const entries=[];for(const [key,item] of Object.entries(value))entries.push([key,await inlineBackupAssets(item)]);return Object.fromEntries(entries);}
  return value;
}
export function Templates({data,commit,notify,useTemplate,requireAccount}) {
  const [edit,setEdit]=useState(null);
  const [importing,setImporting]=useState(false);
  const [error,setError]=useState('');
  const [reading,setReading]=useState(false);
  const [saving,setSaving]=useState(false);
  const [query,setQuery]=useState('');
  const [category,setCategory]=useState('Todos');
  const [onlyFavorites,setOnlyFavorites]=useState(false);
  const artworkMode=importing||!!edit?.artwork;
  const format=a4Artwork(!!edit?.artworkLandscape);
  const imageInfo=edit?.artworkWidth?artworkInfo(edit.artworkWidth,edit.artworkHeight,format.landscape):null;
  const close=()=>{if(!reading&&!saving)setEdit(null);};
  function open(template,asArtwork=false){
    if(!requireAccount())return;
    setError('');setImporting(asArtwork);setEdit(template);
  }
  async function upload(file){
    if(!file)return;
    setReading(true);setError('');
    try {
      const image=await readArtwork(file);
      setEdit(current=>({...current,artwork:image.src,artworkWidth:image.width,artworkHeight:image.height,
        artworkLandscape:image.width>image.height,optimizedArtwork:image.optimized,
        name:current.name||file.name.replace(/\.[^.]+$/,'').slice(0,100)}));
    } catch(error){setError(error.message);}
    finally{setReading(false);}
  }
  async function save(e) {
    e.preventDefault();
    setError('');
    if(artworkMode&&!edit.artwork){setError('Escolha a imagem do cartaz para salvar.');return;}
    if(!edit.name.trim()){setError('Informe um nome para o modelo.');return;}
    const earlier=data.templates.find(t=>t.id===edit.id);
    const next={...edit,name:edit.name.trim(),id:earlier?.id||id(),version:(earlier?.version||0)+1};
    const list=earlier?data.templates.map(t=>t.id===earlier.id?next:t):[next,...data.templates];
    setSaving(true);
    try {
      if(await commit({...data,templates:list,events:[event('Modelo salvo',next.name),...data.events]})){setEdit(null);notify('Modelo salvo.');}
      else setError('Não foi possível salvar o modelo. Confira sua sessão e tente novamente.');
    } finally {setSaving(false);}
  }
  async function remove(){
    if(!window.confirm('Excluir este modelo personalizado? Os lotes existentes serão preservados.'))return;
    if(await commit({...data,templates:data.templates.filter(t=>t.id!==edit.id)})){setEdit(null);notify('Modelo excluído.');}
  }
  const allTemplates=[...officialTemplates,...data.templates,...builtins.filter(t=>!t.official)];
  const visibleTemplates=allTemplates.filter(t=>{
    const matchesText=(t.name+' '+(t.headline||'')+' '+(t.theme||'')).toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR'));
    return matchesText&&(category==='Todos'||templateCategory(t)===category)&&(!onlyFavorites||data.favorites.includes('template:'+t.id));
  });
  const officialVisible=visibleTemplates.filter(t=>officialTemplates.some(o=>o.id===t.id));
  const personalVisible=visibleTemplates.filter(t=>!officialTemplates.some(o=>o.id===t.id));
  async function toggleFavorite(template) {
    if(!requireAccount())return;
    const key='template:'+template.id;
    const favorites=data.favorites.includes(key)?data.favorites.filter(value=>value!==key):[...data.favorites,key];
    if(await commit({...data,favorites}))notify(data.favorites.includes(key)?'Modelo removido dos favoritos.':'Modelo salvo nos favoritos.');
  }
  function templateItem(t,index) {
    return <div className="templateItem" key={t.id}><TemplateCard template={t} index={index} onUse={useTemplate}
      onEdit={t=>open(t.official?{...t,official:false,name:t.name+' · Cópia'}:{...t,name:builtins.some(b=>b.id===t.id)?t.name+' · Cópia':t.name})}/>
      <IconButton className="templateFavorite" icon={Star} label={data.favorites.includes('template:'+t.id)?'Remover dos favoritos':'Salvar nos favoritos'} aria-pressed={data.favorites.includes('template:'+t.id)} onClick={()=>toggleFavorite(t)}/>
    </div>;
  }
  return <><PageHeading title="Editor de templates" subtitle="Explore modelos e personalize a identidade das suas ofertas."><Button icon={Images} onClick={()=>open({...builtins[0],id:'',name:'',bg:'#ffffff',ink:'#211b29',
      headline:'',descFont:'Poppins',artworkLandscape:false,contentStart:.27},true)}>Importar arte</Button>
      <Button icon={Plus} variant="primary" onClick={()=>open({...builtins[0],id:'',name:'Novo modelo'})}>Novo modelo</Button></PageHeading>
    <section className="panel templateFilters" aria-label="Filtros de modelos">
      <label className="search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar por nome ou tema" aria-label="Buscar modelos"/></label>
      <Select options={templateCategories} value={category} onChange={setCategory}/>
      <Check checked={onlyFavorites} onChange={e=>setOnlyFavorites(e.target.checked)}>Só favoritos</Check>
      <span className="countLabel">{visibleTemplates.length} modelo(s)</span>
    </section>
    {officialVisible.length>0&&<section className="module-section">
      <div className="section-heading"><div><h2>Coleção 3D do site</h2><p>Modelos oficiais disponíveis para todas as contas. As prévias usam produtos de exemplo.</p></div></div>
      <div className="templateGrid officialTemplateGrid">{officialVisible.map((t,index)=>templateItem(t,index))}</div>
    </section>}
    {personalVisible.length>0&&<section className="module-section">
      <div className="section-heading"><div><h2>Outros modelos</h2></div></div>
      <div className="templateGrid">{personalVisible.map((t,index)=>templateItem(t,index))}</div>
    </section>}
    {!visibleTemplates.length&&<Empty icon={Search} title="Nenhum modelo encontrado" detail="Tente outro termo ou limpe o filtro de favoritos."/>}
    {edit&&<Modal wide title={importing?'Importar arte de cartaz':'Personalizar modelo'} onClose={close}>
      <form onSubmit={save}>
        {error&&<p className="inlineError" role="alert">{error}</p>}
        {artworkMode&&<div className="artworkInfo">
          <div>
            <strong>Arte de página inteira em A4</strong>
            <p>{format.width} × {format.height} mm · {format.pixels.join(' × ')} px a 300 DPI</p>
            <p>Envie PNG, JPG ou JPEG com espaço livre para a descrição e o preço. Escolha a orientação da folha abaixo.</p>
          </div>
          <label className="btn upload"><Images size={17}/>{reading?'Lendo imagem…':edit.artwork?'Trocar imagem':'Escolher imagem'}
            <input type="file" aria-label="Arquivo de arte do cartaz" accept=".png,.jpg,.jpeg,image/png,image/jpeg" disabled={reading||saving}
              onChange={e=>{const file=e.target.files?.[0];e.target.value='';upload(file);}}/>
          </label>
          {imageInfo&&<p className="artworkDetail">Imagem enviada: {edit.artworkWidth} × {edit.artworkHeight} px · {imageInfo.resolution} DPI em A4.
            {imageInfo.ratioMismatch?' A proporção difere do A4. A imagem será centralizada com margens.':''}
            {imageInfo.resolution<285?' Use uma arte maior se precisar de mais nitidez na impressão.':''}
            {edit.optimizedArtwork?' Arquivo otimizado para upload, com a mesma largura e altura.':''}</p>}
        </div>}
        <div className="advancedPoster">
          {artworkMode&&!edit.artwork?<Empty icon={Images} title="Prévia da arte" detail="Escolha a imagem para ver a posição do produto e do preço."/>:
            <CanvasPreview poster={posterFromProduct(sample,edit,{shape:splashes[0],color:'#ffad24',splashPrice:false})}
              config={artworkMode||edit.theme?{...cfg,...format}:cfg}/>}
          <div className="formGrid two">
        <Field label="Nome do modelo"><input value={edit.name} required maxLength={100} onChange={e=>setEdit({...edit,name:e.target.value})}/></Field>
        {artworkMode?<>
          <Field label="Orientação da arte"><Select options={['Retrato','Paisagem']} value={format.landscape?'Paisagem':'Retrato'} onChange={v=>setEdit({...edit,artworkLandscape:v==='Paisagem'})}/></Field>
          <Field label="Altura reservada ao cabeçalho (%)"><input type="number" min="0" max="50" value={Math.round(artworkStart(edit)*100)}
            onChange={e=>setEdit({...edit,contentStart:Math.max(0,Math.min(50,Number(e.target.value)))/100})}/></Field>
          <Check checked={edit.showArtworkFooter!==false} onChange={e=>setEdit({...edit,showArtworkFooter:e.target.checked})}>Mostrar validade e loja</Check>
        </>:<Field label="Título do cartaz"><input value={edit.headline} required maxLength={75} onChange={e=>setEdit({...edit,headline:e.target.value})}/></Field>}
        {Object.entries(artworkMode?{bg:'Cor das margens',ink:'Cor do texto'}:{bg:'Cor de fundo',accent:'Cor do cabeçalho',ink:'Cor do texto'}).map(([k,label])=><Field key={k} label={label}><input type="color" value={edit[k]} onChange={e=>setEdit({...edit,[k]:e.target.value})}/></Field>)}
        <Field label="Fonte da descrição"><Select options={fonts.map(f=>f.name)} value={edit.descFont} onChange={descFont=>setEdit({...edit,descFont})}/></Field>
        <Field label="Fonte do preço"><Select options={fonts.map(f=>f.name)} value={edit.priceFont} onChange={priceFont=>setEdit({...edit,priceFont})}/></Field>
        <Check checked={!!edit.photo} onChange={e=>setEdit({...edit,photo:e.target.checked})}>Incluir imagem do produto</Check>
        {!artworkMode&&!edit.theme&&<Check checked={!!edit.paper} onChange={e=>setEdit({...edit,paper:e.target.checked})}>Cabeçalho econômico</Check>}
      </div></div><div className="modalActions">
        {data.templates.some(t=>t.id===edit.id)&&<><Button icon={Trash2} onClick={remove}>Excluir</Button><Button icon={Copy} onClick={()=>setEdit({...edit,id:'',name:edit.name+' · Cópia'})}>Duplicar</Button></>}
        <Button variant="primary" type="submit" disabled={reading||saving||(artworkMode&&!edit.artwork)}>{saving?'Salvando…':'Salvar modelo'}</Button>
      </div></form>
    </Modal>}
  </>;
}
const fontSamples=['SUPER OFERTA','ARROZ 5 KG','R$ 19,97','PREÇO BAIXO'];
export function Fonts({data,commit,requireAccount}) {
  const [sample,setSample]=useState(fontSamples[0]);
  const [query,setQuery]=useState('');
  const [category,setCategory]=useState('');
  const [favorites,setFavorites]=useState(false);
  const source=fonts.filter(f=>f.name.toLowerCase().includes(query.toLowerCase())&&(!category||f.category===category)&&(!favorites||data.favorites.includes(f.name)));
  const favorite=(name)=>requireAccount()&&commit({...data,favorites:data.favorites.includes(name)?data.favorites.filter(f=>f!==name):[...data.favorites,name]});
  return <><PageHeading title="Biblioteca de fontes" subtitle="Compare fontes promocionais com uma prévia em tamanho real."/>
    <section className="panel libraryFilters"><div className="toolbar"><div className="search"><Search size={17}/><input aria-label="Pesquisar fonte" placeholder="Pesquisar fonte" value={query} onChange={e=>setQuery(e.target.value)}/></div>
      <Select options={[...new Set(fonts.map(f=>f.category))]} placeholder="Todas as categorias" value={category} onChange={setCategory}/><Select options={fontSamples} value={sample} onChange={setSample}/><Check checked={favorites} onChange={e=>setFavorites(e.target.checked)}>Favoritas</Check>
    </div></section><div className="fontGrid">{source.map(f=><article className="panel fontCard" key={f.name}><div className="fontSample" style={{fontFamily:'"'+f.name+'", Arial'}}>{sample}</div><div className="templateMeta"><div><strong>{f.name}</strong><small>{f.category}</small></div><IconButton icon={Star} label={data.favorites.includes(f.name)?'Remover favorita':'Favoritar fonte'} aria-pressed={data.favorites.includes(f.name)} onClick={()=>favorite(f.name)}/></div></article>)}</div>{!source.length&&<Empty icon={Search} title="Nenhuma fonte encontrada"/>}
  </>;
}
export function Splashes({data,commit,requireAccount}) {
  const [color,setColor]=useState('#ffab20');
  const [only,setOnly]=useState(false);
  return <><PageHeading title="Splash de Ofertas" subtitle="Veja como cada forma destaca o preço. Aplique sua escolha na criação ou na galeria."/>
  <section className="panel libraryFilters"><div className="toolbar"><Field label="Cor da prévia"><input aria-label="Cor da prévia" type="color" value={color} onChange={e=>setColor(e.target.value)}/></Field><Check checked={only} onChange={e=>setOnly(e.target.checked)}>Favoritos</Check></div></section>
  <div className="templateGrid">{splashes.filter(shape=>!only||data.favorites.includes('splash:'+shape)).map(shape=><article className="templateCard" key={shape}>
    <CanvasPreview poster={posterFromProduct(sample,builtins[4],{shape,color,splashPrice:true})} config={cfg}/>
    <div className="templateMeta"><strong>{shape}</strong><IconButton icon={Star} label="Alternar favorito" aria-pressed={data.favorites.includes('splash:'+shape)} onClick={()=>requireAccount()&&commit({...data,favorites:data.favorites.includes('splash:'+shape)?data.favorites.filter(f=>f!=='splash:'+shape):[...data.favorites,'splash:'+shape]})}/></div>
  </article>)}</div>
  </>;
}
export function History({data,openBatch,commit,notify,go}) {
  const [query,setQuery]=useState('');
  const filtered=data.batches.filter(b=>b.name.toLowerCase().includes(query.toLowerCase()));
  async function copy(batch) {
    const clone={...structuredClone(batch),id:id(),name:batch.name+' · Cópia',created:now()};
    if(await commit({...data,batches:[clone,...data.batches],events:[event('Lote duplicado',clone.name,clone.config.store),...data.events]})){openBatch(clone);notify('Lote duplicado.');}
  }
  async function remove(batch) {
    if(!window.confirm('Excluir o lote '+batch.name+'?'))return;
    if(await commit({...data,batches:data.batches.filter(b=>b.id!==batch.id),events:[event('Lote excluído',batch.name,batch.config.store),...data.events]}))notify('Lote excluído.');
  }
  return <><PageHeading title="Histórico de lotes" subtitle="Reabra cartazes e encartes com os preços e estilos salvos."/><section className="panel tablePanel"><div className="toolbar"><div className="search"><Search size={17}/><input aria-label="Buscar lotes" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar pelo nome do lote"/></div></div>
    {filtered.length?<div className="tableScroll"><table><thead><tr><th>Lote</th><th>Data</th><th>Ofertas</th><th>Formato</th><th>Ações</th></tr></thead><tbody>{filtered.map(b=><tr key={b.id}><td><strong>{b.name}</strong><small>{b.kind==='leaflet'?'Encarte':'Cartazes'}</small></td><td>{dateLabel(b.created)}</td><td>{b.items.length}</td><td>{b.config.format}</td><td><div className="actions"><Button icon={FolderOpen} onClick={()=>openBatch(b)}>Reabrir</Button><IconButton icon={Copy} label="Duplicar lote" onClick={()=>copy(b)}/><IconButton icon={Trash2} label="Excluir lote" onClick={()=>remove(b)}/></div></td></tr>)}</tbody></table></div>:<Empty icon={Files} title="Nenhum lote encontrado" detail="Seus lotes aparecem após a geração."><Button onClick={()=>go('posters')}>Criar cartazes</Button></Empty>}
    </section></>;
}
export function Printing({data,go}) {
  const records=data.events.filter(e=>e.name==='Impressão solicitada'||e.name==='Exportação realizada');
  return <><PageHeading title="Histórico de impressão" subtitle="Consulte exportações e solicitações de impressão."/><section className="panel">
    {records.length?<ul className="eventList">{records.map(e=><li key={e.id}><div className="tileIcon blue">{e.name==='Impressão solicitada'?<Printer size={17}/>:<ArrowDownToLine size={17}/>}</div><div><strong>{e.name}</strong><small>{e.detail}</small></div><span>{dateLabel(e.created)}</span></li>)}</ul>:<Empty icon={Printer} title="Nenhuma solicitação de impressão" detail="Abra um lote salvo para preparar um PDF de impressão."><Button onClick={()=>go('history')}>Abrir histórico de lotes</Button></Empty>}
  </section></>;
}
export function Companies({data,commit,notify,requireAccount}) {
  const [editing,setEditing]=useState(null);
  const [error,setError]=useState('');
  async function save(e){
    e.preventDefault();
    if(!editing.name.trim()){setError('Informe um nome.');return;}
    let next;
    if(editing.kind==='company') {
      const {kind,...company}=editing;
      next={...data,company};
    } else {
      const {kind,...store}=editing;
      const entry={...store,id:store.id||id()};
      next={...data,stores:store.id?data.stores.map(s=>s.id===store.id?entry:s):[...data.stores,entry]};
    }
    if(await commit({...next,events:[event('Cadastro atualizado',editing.name),...data.events]})){setEditing(null);notify('Cadastro salvo.');}
  }
  async function remove(){
    if(data.offers.some(o=>o.store===editing.id)||data.campaigns.some(c=>c.store===editing.id)||data.batches.some(b=>b.config.store===editing.id)){setError('Essa loja possui ofertas, campanhas ou lotes vinculados.');return;}
    if(window.confirm('Excluir esta loja?')&&await commit({...data,stores:data.stores.filter(s=>s.id!==editing.id)})){setEditing(null);notify('Loja excluída.');}
  }
  function open(value){if(requireAccount()){setError('');setEditing(value);}}
  return <><PageHeading title="Empresas e lojas" subtitle="Gerencie os dados da sua empresa e cadastre filiais."><Button icon={Plus} variant="primary" onClick={()=>open({kind:'store',name:'',cnpj:'',address:'',phone:''})}>Nova loja</Button></PageHeading>
  <section className="panel"><div className="section-heading"><div><h2>{data.company?.name||'Sua empresa'}</h2><p>{data.company?.cnpj||'Dados do espaço de trabalho'}</p></div><Button icon={Pencil} onClick={()=>open({...data.company,kind:'company'})}>Editar empresa</Button></div>
  {data.stores.length?<ul className="eventList">{data.stores.map(s=><li key={s.id}><div className="tileIcon blue"><Building2 size={19}/></div><div><strong>{s.name}</strong><small>{s.address||s.cnpj||'Loja'}</small></div><IconButton icon={Pencil} label={'Editar '+s.name} onClick={()=>open({...s,kind:'store'})}/></li>)}</ul>:<Empty icon={Building2} title="Nenhuma loja cadastrada"/>}</section>
  {editing&&<Modal title={editing.kind==='company'?'Editar empresa':editing.id?'Editar loja':'Cadastrar loja'} onClose={()=>setEditing(null)}>
    <form onSubmit={save}>{error&&<p className="inlineError">{error}</p>}<div className="formGrid two">{Object.entries({name:'Nome',cnpj:'CNPJ',address:'Endereço',phone:'Telefone'}).map(([key,label])=><Field key={key} label={label}><input required={key==='name'} maxLength={150} value={editing[key]||''} onChange={e=>setEditing({...editing,[key]:e.target.value})}/></Field>)}</div>
    <div className="modalActions">{editing.id&&<Button icon={Trash2} onClick={remove}>Excluir loja</Button>}<Button variant="primary" type="submit">Salvar</Button></div></form>
  </Modal>}</>;
}
export function Campaigns({data,commit,notify,requireAccount}) {
  const [editing,setEditing]=useState(null);
  const [error,setError]=useState('');
  const [filter,setFilter]=useState('');
  const work=data.campaigns.filter(c=>!filter||campaignStatus(c)===filter);
  const statuses=['Rascunho','Programada','Ativa','Encerrada','Arquivada'];
  function edit(value){if(requireAccount()){setEditing(value);setError('');}}
  async function save(e) {
    e.preventDefault();
    if(editing.start>editing.end){setError('Informe um período válido.');return;}
    const record={...editing,id:editing.id||id()};
    const campaigns=editing.id?data.campaigns.map(c=>c.id===editing.id?record:c):[record,...data.campaigns];
    if(await commit({...data,campaigns,events:[event('Campanha salva',editing.name,editing.store),...data.events]})){setEditing(null);notify('Campanha salva.');}
  }
  return <><PageHeading title="Campanhas" subtitle="Programe ofertas e acompanhe o período de cada campanha."><Button icon={Plus} variant="primary" onClick={()=>edit({name:'',start:'',end:'',status:'Rascunho',store:'',template:builtins[0].id,products:[]})}>Nova campanha</Button></PageHeading>
    <section className="panel"><div className="toolbar plain"><Select placeholder="Todos os status" options={statuses} value={filter} onChange={setFilter}/></div>
    {work.length?<ul className="eventList">{work.map(c=><li key={c.id}><div className="tileIcon orange"><Tags size={18}/></div><div><strong>{c.name}</strong><small>{dateLabel(c.start)} – {dateLabel(c.end)} · {c.products.length} produtos</small></div><span className="pill">{campaignStatus(c)}</span><IconButton icon={Pencil} label="Editar campanha" onClick={()=>edit(c)}/><IconButton icon={Copy} label="Duplicar campanha" onClick={()=>edit({...c,id:undefined,name:c.name+' · Cópia',status:'Rascunho'})}/></li>)}</ul>:<Empty icon={Tags} title="Nenhuma campanha encontrada"/>}</section>
    {editing&&<Modal wide title={editing.id?'Editar campanha':'Criar campanha'} onClose={()=>setEditing(null)}><form onSubmit={save}>{error&&<p className="inlineError">{error}</p>}<div className="formGrid three">
      <Field label="Nome"><input value={editing.name} required onChange={e=>setEditing({...editing,name:e.target.value})}/></Field>
      <Field label="Status"><Select options={[{value:'Rascunho',label:'Rascunho'},{value:'Ativa',label:'Publicada, conforme datas'},{value:'Arquivada',label:'Arquivada'}]} value={editing.status} onChange={status=>setEditing({...editing,status})}/></Field>
      <Field label="Loja"><Select options={storeOptions(data)} placeholder="Todas as lojas" value={editing.store} onChange={store=>setEditing({...editing,store})}/></Field>
      <Field label="Início"><input type="date" required value={editing.start} onChange={e=>setEditing({...editing,start:e.target.value})}/></Field>
      <Field label="Fim"><input type="date" required value={editing.end} onChange={e=>setEditing({...editing,end:e.target.value})}/></Field>
      <Field label="Modelo"><Select options={[...data.templates,...builtins].map(t=>({value:t.id,label:t.name}))} value={editing.template} onChange={template=>setEditing({...editing,template})}/></Field>
    </div><details className="details"><summary>Produtos da campanha ({editing.products.length})</summary><div className="campaignProducts">{data.products.map(p=><Check key={p.id} checked={editing.products.includes(p.id)} onChange={e=>setEditing({...editing,products:e.target.checked?[...editing.products,p.id]:editing.products.filter(x=>x!==p.id)})}>{p.commercial||p.name}</Check>)}</div></details>
    <div className="modalActions"><Button variant="primary" type="submit">Salvar campanha</Button></div></form></Modal>}
  </>;
}
export function Media({data,commit,notify,requireAccount}) {
  const [query,setQuery]=useState('');
  const [edit,setEdit]=useState(null);
  const [busy,setBusy]=useState(false);
  const [matching,setMatching]=useState(false);
  function bestProduct(name,ean='',code='') {
    const cleanName=normalized(name);
    const cleanEan=String(ean||'').replace(/\D/g,'');
    const cleanCode=normalized(code);
    if(cleanEan){const exact=data.products.find(p=>String(p.ean||'').replace(/\D/g,'')===cleanEan);if(exact)return exact;}
    if(cleanCode){const exact=data.products.find(p=>normalized(p.code)===cleanCode);if(exact)return exact;}
    if(!cleanName)return null;
    const words=String(name).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().match(/[a-z0-9]{3,}/g)||[];
    let best=null,bestScore=0;
    for(const product of data.products){
      const label=product.commercial||product.name;
      const target=normalized(label+' '+product.brand+' '+product.weight);
      const score=cleanName===normalized(label)?1:(words.length?words.filter(word=>target.includes(normalized(word))).length/words.length:0);
      if(score>bestScore){best=product;bestScore=score;}
    }
    return bestScore>=.6?best:null;
  }
  async function associate(media,productId) {
    const product=data.products.find(p=>p.id===productId);
    const nextMedia=data.media.map(m=>m.id===media.id?{...m,productId:product?.id||''}:m);
    const products=data.products.map(p=>{
      if(p.id===product?.id)return {...p,image:media.image,imageSource:'gallery',imageAttribution:'Imagem da galeria'};
      if(!product&&p.image===media.image&&p.imageSource==='gallery')return {...p,image:'',imageSource:'',imageAttribution:''};
      return p;
    });
    if(await commit({...data,media:nextMedia,products}))notify(product?'Imagem associada a '+(product.commercial||product.name)+'.':'Associação removida.');
  }
  async function matchByName() {
    if(!requireAccount())return;
    setMatching(true);let count=0;
    const used=new Set(data.media.map(m=>m.productId).filter(Boolean));
    const media=data.media.map(item=>{
      if(item.productId)return item;
      const product=bestProduct(item.name,item.ean,item.code);
      if(!product||product.image||used.has(product.id))return item;
      used.add(product.id);count++;
      return {...item,productId:product.id};
    });
    const byId=new Map(media.filter(m=>m.productId).map(m=>[m.productId,m]));
    const products=data.products.map(p=>!p.image&&byId.has(p.id)?{...p,image:byId.get(p.id).image,imageSource:'gallery',imageAttribution:'Imagem da galeria'}:p);
    try {if(count&&await commit({...data,media,products}))notify(count+' imagem(ns) associada(s) pelo nome.');else notify('Não encontrei novas correspondências. Confira o nome dos arquivos ou associe manualmente.');}
    catch(error){notify(error.message||'Não foi possível associar as imagens.',true);}
    finally {setMatching(false);}
  }
  async function add(files) {
    if(!requireAccount())return;
    setBusy(true);
    try {
      const entries=[];
      for(const file of files){
        const image=await imageData(file);
        if([...data.media,...entries].some(m=>m.image===image))continue;
        const name=file.name.replace(/\.[^.]+$/,'');
        const candidate=bestProduct(name,/^\d{8,14}$/.test(name)?name:'',name);
        const product=candidate&&!candidate.image?candidate:null;
        entries.push({id:id(),name,ean:product?.ean||(/^\d{8,14}$/.test(name)?name:''),code:product?.code||name,brand:product?.brand||'',category:product?.category||'',productId:product?.id||'',image});
      }
      const products=data.products.map(p=>p.image?p:{...p,image:entries.find(m=>m.productId===p.id)?.image||'',imageSource:entries.some(m=>m.productId===p.id)?'gallery':p.imageSource,imageAttribution:entries.some(m=>m.productId===p.id)?'Imagem da galeria':p.imageAttribution});
      if(entries.length&&await commit({...data,media:[...entries,...data.media],products}))notify(entries.length+' imagem(ns) adicionada(s).');
      else if(!entries.length)notify('As imagens já estavam cadastradas.');
    } catch(e){notify(e.message,true);}
    finally{setBusy(false);}
  }
  async function save(e){
    e.preventDefault();
    const selected=data.products.find(p=>p.id===edit.productId);
    const products=data.products.map(p=>p.id===selected?.id?{...p,image:edit.image,imageSource:'gallery',imageAttribution:'Imagem da galeria'}:p);
    if(await commit({...data,products,media:data.media.map(m=>m.id===edit.id?edit:m)})){setEdit(null);notify('Imagem atualizada.');}
  }
  const images=data.media.filter(m=>[m.name,m.ean,m.code,m.brand,m.category].join(' ').toLowerCase().includes(query.toLowerCase()));
  return <><PageHeading title="Banco de imagens" subtitle="Envie imagens, associe pelo nome do arquivo ou escolha manualmente o produto correspondente."><Button icon={Search} disabled={matching||!data.media.length} onClick={matchByName}>{matching?'Associando…':'Associar pelo nome'}</Button><ImageInput label={busy?'Enviando…':'Enviar imagens'} onLoad={files=>{if(!busy)add(files);}} multiple/></PageHeading>
    <section className="panel libraryFilters"><div className="search"><Search size={17}/><input aria-label="Buscar imagens" placeholder="Buscar por nome, marca ou código" value={query} onChange={e=>setQuery(e.target.value)}/></div><span className="muted">A associação automática usa EAN, código e semelhança do nome do arquivo.</span></section>
    {images.length?<div className="templateGrid">{images.map(m=><article className="templateCard mediaCard" key={m.id}><ProductThumb src={m.image} name={m.name}/><div className="templateMeta"><div><strong>{m.name}</strong><small>{m.ean||m.code||'Sem código'}</small></div><IconButton icon={Pencil} label="Editar imagem" onClick={()=>setEdit(m)}/></div><div className="mediaAssociation"><Field label="Produto associado"><Select value={m.productId||''} placeholder="Escolher produto" options={data.products.map(p=>({value:p.id,label:p.commercial||p.name}))} onChange={value=>associate(m,value)}/></Field></div></article>)}</div>:<Empty icon={Images} title="Nenhuma imagem encontrada" detail="Envie imagens para associar pelo nome ou escolha o produto manualmente."/>}
    {edit&&<Modal title="Editar imagem" onClose={()=>setEdit(null)}><form onSubmit={save}><div className="formGrid two">{Object.entries({name:'Descrição',ean:'EAN / GTIN',code:'Código interno',brand:'Marca',category:'Categoria'}).map(([key,label])=><Field key={key} label={label}><input required={key==='name'} value={edit[key]} onChange={e=>setEdit({...edit,[key]:e.target.value})}/></Field>)}</div><Field label="Associar ao produto"><Select value={edit.productId||''} placeholder="Escolher produto" options={data.products.map(p=>({value:p.id,label:p.commercial||p.name}))} onChange={productId=>setEdit({...edit,productId})}/></Field><div className="modalActions"><Button icon={Trash2} onClick={async()=>{if(window.confirm('Excluir imagem da biblioteca?')&&await commit({...data,media:data.media.filter(m=>m.id!==edit.id)}))setEdit(null);}}>Excluir</Button><Button type="submit" variant="primary">Salvar</Button></div></form></Modal>}
  </>;
}
export function Account({user,data,requireAccount,go,signOut,section,theme,setTheme,commit,notify}) {
  const [backupBusy,setBackupBusy]=useState(false);
  async function exportBackup() {
    if(!requireAccount()||backupBusy)return;
    setBackupBusy(true);
    try {
      const backup={product:'Seu Cartaz Agora',version:1,createdAt:new Date().toISOString(),data:await inlineBackupAssets(data)};
      const blob=new Blob([JSON.stringify(backup)],{type:'application/json'});
      const url=URL.createObjectURL(blob);const link=document.createElement('a');
      link.href=url;link.download='backup-seu-cartaz-agora-'+new Date().toISOString().slice(0,10)+'.json';link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);notify('Cópia de segurança baixada.');
    } catch(error){notify(error.message||'Não foi possível criar o backup.',true);}
    finally{setBackupBusy(false);}
  }
  async function importBackup(file) {
    if(!file||!requireAccount())return;
    if(file.size>200*1024*1024){notify('O arquivo de backup ultrapassa 200 MB.',true);return;}
    try {
      const parsed=JSON.parse(await file.text());const restored=parsed?.data||parsed;
      const keys=Object.keys(empty());
      if(!restored||typeof restored.company?.name!=='string'||keys.some(key=>key!=='company'&&!Array.isArray(restored[key])))throw Error('Este arquivo não parece ser um backup válido do Seu Cartaz Agora.');
      if(!window.confirm('Restaurar este backup vai substituir os dados atuais deste espaço de trabalho. Deseja continuar?'))return;
      if(await commit(restored))notify('Backup restaurado com sucesso.');
    } catch(error){notify(error.message||'Não foi possível restaurar o backup.',true);}
  }
  if(section==='settings')return <><PageHeading title="Configurações" subtitle="Ajuste suas preferências e mantenha uma cópia dos seus dados."/><section className="panel formGrid three"><Field label="Aparência"><Select options={[{value:'light',label:'Claro'},{value:'dark',label:'Escuro'}]} value={theme} onChange={setTheme}/></Field><Field label="Idioma e moeda"><input readOnly value="Português (Brasil) · BRL"/></Field><Field label="Fuso horário"><input readOnly value="America/Fortaleza"/></Field></section>
    <section className="panel backupPanel module-section"><div><h2>Cópia de segurança</h2><p>Baixe produtos, preços, cartazes, modelos, histórico e imagens. Guarde o arquivo em um local seguro.</p><small>Restaurar um backup substitui os dados atuais deste espaço de trabalho.</small></div><div className="actions"><Button icon={ArrowDownToLine} disabled={!user||backupBusy} onClick={exportBackup}>{backupBusy?'Preparando cópia…':'Baixar backup'}</Button><label className={'btn upload'+((backupBusy||!user)?' disabled':'')}><FolderOpen size={16}/> Restaurar backup<input type="file" accept="application/json,.json" disabled={backupBusy||!user} onChange={e=>{const file=e.target.files?.[0];e.target.value='';importBackup(file);}}/></label></div></section>
    <section className="panel module-section"><h2>Impressão</h2><p className="muted">Na prévia, confirme o formato da folha e use escala de 100% na janela de impressão. Baixar o PDF também permite imprimir depois.</p></section></>;
  if(section==='admin')return <><PageHeading title="Administração" subtitle="Consulte o uso do seu espaço de trabalho."/><section className="panel">{user?<><ul className="eventList">{[['Empresa',data.company.name],['Lojas cadastradas',data.stores.length],['Produtos',data.products.length],['Lotes salvos',data.batches.length],['Imagens cadastradas',data.media.length]].map(([label,count])=><li key={label}><div><strong>{label}</strong></div><span>{count}</span></li>)}</ul><div className="actions innerHeading"><Button icon={Building2} onClick={()=>go('companies')}>Gerenciar lojas</Button></div></>:<Empty icon={Building2} title="Entre para ver seu espaço"><Button variant="primary" onClick={requireAccount}>Entrar</Button></Empty>}</section></>;
  return <><PageHeading title="Usuários" subtitle="Consulte a conta administradora do espaço."/><section className="panel">{user?<><ul className="eventList"><li><div className="tileIcon blue"><UserRound size={19}/></div><div><strong>{user.name}</strong><small>{user.email || user.phone}</small></div><span className="pill">Administrador</span></li></ul><div className="modalActions"><Button onClick={signOut}>Sair da conta</Button></div></>:<Empty icon={UserRound} title="Nenhuma sessão iniciada"><Button variant="primary" onClick={requireAccount}>Entrar</Button></Empty>}</section></>;
}

