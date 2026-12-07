(() => {
  const ACCOUNTS = ['Jacked-cpu'];
  const COUNT = 4;

  const grid = document.getElementById('project-grid');
  if (!grid) return;

  const escapeHtml = (value = '') =>
    String(value).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[ch]));

  const formatDate = (iso) => {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const DESCRIPTIONS = {
    MAYUNDO: 'Reverse engineering a PyInstaller-packed Windows spyware and USB worm, with hashes, IOCs and cleanup steps.',
    SSHole: 'CVE-2026-123158 lab: OpenSSH password-auth bypass on musl without PAM, reproduced in an Alpine VM.',
    java4shell: 'CVE-2026-114938 lab harness for the OpenJDK Base64 intrinsic memory corruption, with mitigation modes.',
    samba: 'Six verified SMB and privilege-escalation proof-of-concepts with reverse-shell tooling and reproduction steps.',
    vulnmart: 'Deliberately vulnerable PHP storefront for practising web exploitation end to end.'
  };

  const describe = (repo) => DESCRIPTIONS[repo.name] || repo.description || 'No description provided.';

  const language = (repo) => repo.language || 'Code';

  const stats = (repo) =>
    repo.stargazers_count > 0 ? `★ ${repo.stargazers_count}` : 'Public';

  function card(repo, index) {
    const featured = index === 0;
    const kicker = featured ? `Latest · ${repo.account}` : repo.account;
    return `
      <article class="project${featured ? ' project-featured' : ''}">
        <div class="project-head">
          <span class="project-kicker">${escapeHtml(kicker)}</span>
          <a href="${escapeHtml(repo.html_url)}" class="project-arrow" target="_blank" rel="noopener" aria-label="View ${escapeHtml(repo.name)} on GitHub">↗</a>
        </div>
        <h3>${escapeHtml(repo.name)}</h3>
        <p class="${featured ? 'project-lead' : ''}">${escapeHtml(describe(repo))}</p>
        <div class="project-foot">
          <div class="project-tags">
            <span>${escapeHtml(language(repo))}</span>
            <span>Updated ${escapeHtml(formatDate(repo.updated_at))}</span>
          </div>
          <div class="repo-stats"><span>${escapeHtml(stats(repo))}</span></div>
        </div>
      </article>`;
  }

  function observeReveals() {
    const items = grid.querySelectorAll('.reveal');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduceMotion || !('IntersectionObserver' in window)) {
      items.forEach((item) => item.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      }
    }, { threshold: 0.15 });

    items.forEach((item) => observer.observe(item));
  }

  async function fetchAccount(account) {
    const url = `https://api.github.com/users/${encodeURIComponent(account)}/repos?sort=updated&direction=desc&per_page=100&type=owner`;
    const response = await fetch(url, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(`GitHub API ${response.status} for ${account}`);

    const repos = await response.json();
    if (!Array.isArray(repos)) throw new Error(`Unexpected GitHub response for ${account}`);

    return repos
      .filter((repo) => !repo.fork && !repo.private)
      .sort((a, b) =>
        new Date(b.updated_at) - new Date(a.updated_at) ||
        b.stargazers_count - a.stargazers_count)
      .slice(0, COUNT)
      .map((repo) => ({ ...repo, account }));
  }

  (async () => {
    try {
      const results = await Promise.allSettled(ACCOUNTS.map(fetchAccount));
      const repos = results
        .filter((result) => result.status === 'fulfilled')
        .flatMap((result) => result.value)
        .sort((a, b) =>
          new Date(b.updated_at) - new Date(a.updated_at) ||
          b.stargazers_count - a.stargazers_count)
        .slice(0, COUNT);

      if (!repos.length) return;

      grid.innerHTML = repos.map(card).join('');
      grid.classList.toggle('project-grid--four', repos.length === COUNT);
      observeReveals();
    } catch (error) {
      console.warn('Could not load latest GitHub projects:', error);
      // Leave the hardcoded cards in place as a fallback.
    }
  })();
})();