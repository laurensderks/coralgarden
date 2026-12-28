// One About panel for the three dives and the field guide. Source counts
// and inclusion criteria are recorded in Publish/about-sources.cjs.
;(() => {
  const actions = document.querySelector('header .actions')
  const button = document.createElement('button')
  button.type = 'button'
  button.id = 'about'
  button.className = actions ? 'glass' : 'guideAbout'
  button.setAttribute('aria-label', 'About')
  button.setAttribute('aria-haspopup', 'dialog')
  button.setAttribute('aria-controls', 'aboutDialog')
  button.title = 'About Into the Current'
  button.innerHTML = `
    <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
      <circle cx="12" cy="12" r="10"/><path d="M11 11h1v6m-1.5 0h3M12 7v.2" />
    </svg><span>About</span>`
  if (actions) actions.append(button)
  else document.querySelector('header .btn').before(button)

  const dialog = document.createElement('dialog')
  dialog.id = 'aboutDialog'
  dialog.setAttribute('aria-labelledby', 'aboutLabel aboutTitle')
  dialog.innerHTML = `
    <div class="aboutMast">
      <div id="aboutName"><span id="aboutLabel">About the project</span><h2 id="aboutTitle">Into the Current</h2></div>
      <button type="button" autofocus aria-label="Close About" title="Close">
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="m6 6 12 12M6 18 18 6"/></svg>
      </button>
    </div>
    <div class="aboutText" tabindex="0" role="region" aria-label="Project information">
      <p>School teacher <strong>Laurens Derks</strong> created this virtual dive to explore creative uses of artificial intelligence in student learning. In one lesson, students can investigate the same patch of reef by day and by night.</p>
      <p>With Astra, his AI assistant, Laurens wrote code, built 3D models and animated marine life. He used Blender for modelling and animation and Unreal Engine to test scenes. Both are free for schools. Three.js renders the reef in your browser.</p>

      <h3>How closely does it match the reef?</h3>
      <p>The models draw on <strong>224 documented photographic references</strong>. The field guide’s 50 student observations cite <strong>51 scientific studies and reports</strong>.</p>
      <p>The simulation combines Great Barrier Reef habitats. How often you see an animal and when it appears are estimates. Check what you see against the research in <em>Field notes and sources</em> and <em>Compare after dark</em>.</p>
      <p>Laurens has taken care to represent reef life faithfully. He does not teach science or biology and has no formal training in marine science. Any errors are unintentional.</p>
      <a class="aboutContact" href="https://au.linkedin.com/in/ictlaurens" target="_blank" rel="noopener noreferrer">Share constructive feedback with Laurens on LinkedIn <span aria-hidden="true">↗</span></a>

      <div class="aboutPrivacy">
        <h3>Privacy</h3>
        <p>The dive collects no personal details and uses no analytics. It saves notebook photos and notes in this browser without uploading them. Remove your entries on shared devices. The web host may process your IP address to deliver the site. External sites have their own privacy policies.</p>
      </div>
    </div>`
  document.body.append(dialog)
  const text = dialog.querySelector('.aboutText')
  button.addEventListener('click', () => {
    dialog.showModal()
    text.scrollTop = 0
  })
  dialog.querySelector('button').addEventListener('click', () => dialog.close())
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return
    const r = dialog.getBoundingClientRect()
    if (event.clientX < r.left || event.clientX > r.right ||
        event.clientY < r.top || event.clientY > r.bottom) dialog.close()
  })
  dialog.addEventListener('close', () => button.focus({preventScroll:true}))
})()
