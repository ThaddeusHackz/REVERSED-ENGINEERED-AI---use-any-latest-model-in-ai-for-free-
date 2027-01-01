const CSP = (extra: string) => `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; ${extra}">`

/** Wraps model-written HTML so it can run scripts but cannot load or send anything over the network. */
export function previewDocument(html: string) {
  return `<!doctype html>${CSP("script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:")}${html}`
}

/** Runs code in a worker inside an opaque-origin frame: no cookies, storage or network. */
export function runJavaScript(code: string, timeout = 8000): Promise<string> {
  return new Promise(resolve => {
    const frame = document.createElement('iframe')
    frame.sandbox.add('allow-scripts')
    frame.style.display = 'none'
    const worker = `const out=[];const show=v=>typeof v==='string'?v:JSON.stringify(v);for(const k of ['log','info','warn','error'])console[k]=(...a)=>out.push(a.map(show).join(' '));onmessage=async e=>{try{const r=await new (Object.getPrototypeOf(async()=>{}).constructor)(e.data)();if(r!==undefined)out.push(show(r))}catch(x){out.push('Error: '+x.message)}postMessage(out.join('\\n').slice(0,16000))}`
    frame.srcdoc = `${CSP("script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:")}<script>const w=new Worker(URL.createObjectURL(new Blob([${JSON.stringify(worker)}],{type:'text/javascript'})));w.onmessage=e=>parent.postMessage({box:e.data},'*');onmessage=e=>w.postMessage(e.data.code);parent.postMessage({ready:true},'*')</script>`
    const finish = (output: string) => {
      clearTimeout(timer)
      removeEventListener('message', onMessage)
      frame.remove()
      resolve(output || '(no output)')
    }
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.contentWindow) return
      if (event.data?.ready) frame.contentWindow?.postMessage({ code }, '*')
      else if (typeof event.data?.box === 'string') finish(event.data.box)
    }
    const timer = setTimeout(() => finish('Error: timed out'), timeout)
    addEventListener('message', onMessage)
    document.body.append(frame)
  })
}
