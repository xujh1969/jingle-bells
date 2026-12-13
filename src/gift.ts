const keyFor=(bytes:Uint8Array<ArrayBuffer>)=>crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt','decrypt'])

// The link is self-contained. Its fragment carries a fresh key, IV and authenticated payload.
async function makeLink(name:string){
  const key=crypto.getRandomValues(new Uint8Array(16))
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},await keyFor(key),new TextEncoder().encode(name))
  const token=btoa(String.fromCharCode(...key,...iv,...new Uint8Array(data)))
    .replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
  const url=new URL(location.href)
  url.searchParams.delete('name')
  url.searchParams.delete('finale')
  url.hash='gift='+token
  return url.href
}

export async function readGift(){
  const token=new URLSearchParams(location.hash.slice(1)).get('gift')
  if(!token || token.length>240)return ''
  try{
    const bytes=Uint8Array.from(atob(token.replaceAll('-','+').replaceAll('_','/')),ch=>ch.charCodeAt(0))
    const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(16,28)},await keyFor(bytes.slice(0,16)),bytes.slice(28))
    return new TextDecoder().decode(data).trim().slice(0,32)
  }catch{return ''}
}

export function setupGift(){
  const open=document.querySelector<HTMLButtonElement>('#custom')!
  const dialog=document.querySelector('dialog')!
  const form=dialog.querySelector('form')!
  const friend=form.querySelector<HTMLInputElement>('#friend')!
  const result=form.querySelector<HTMLElement>('#result')!
  const link=form.querySelector<HTMLInputElement>('#address')!
  const message=form.querySelector('output')!
  const submit=form.querySelector<HTMLButtonElement>('button[type=submit]')!
  open.onclick=()=>{dialog.showModal();friend.focus()}
  form.querySelector<HTMLButtonElement>('#close')!.onclick=()=>dialog.close()
  friend.oninput=()=>{
    result.hidden=true
    link.value=''
    message.textContent=''
    submit.disabled=!friend.value.trim()
  }
  form.onsubmit=async event=>{
    event.preventDefault()
    const name=friend.value.trim()
    if(!name)return
    submit.disabled=true
    try{
      const url=await makeLink(name)
      if(name!==friend.value.trim())return
      link.value=url
      result.hidden=false
      message.textContent=['localhost','127.0.0.1','[::1]'].includes(location.hostname)
        ?'当前是本机地址，仅供本机预览。请在公开网站上生成分享链接。':'打开链接，惊喜会在片尾揭晓。'
    }catch{
      message.textContent='请使用 HTTPS 或本机地址生成链接。'
    }finally{submit.disabled=!friend.value.trim()}
  }
  form.querySelector<HTMLButtonElement>('#copy')!.onclick=async()=>{
    const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname)
    try{
      await navigator.clipboard.writeText(link.value)
      message.textContent=local?'已复制本机预览链接，仅本机可以打开。':'链接已复制'
    }catch{
      link.select()
      message.textContent='已选中链接，请手动复制。'
    }
  }
  return open
}
