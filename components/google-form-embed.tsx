const googleFormsPath = /^\/forms\/d\/(?:e\/)?[^/]+\/viewform\/?$/;

function getEmbedUrl(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.hostname !== "docs.google.com" || !googleFormsPath.test(url.pathname)) {
      return null;
    }

    url.searchParams.set("embedded", "true");
    return url.toString();
  } catch {
    return null;
  }
}

export function GoogleFormEmbed() {
  const configuredUrl = process.env.GOOGLE_FORM_EMBED_URL?.trim();

  if (!configuredUrl) {
    return <p className="google-form-message" role="status">Our inquiry form is being set up. Please check back soon.</p>;
  }

  const embedUrl = getEmbedUrl(configuredUrl);
  if (!embedUrl) {
    return <p className="google-form-message" role="alert">The inquiry form is temporarily unavailable.</p>;
  }

  return (
    <div className="google-form">
      <iframe
        className="google-form-frame"
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        src={embedUrl}
        title="Brick By Bisht inquiry form"
      />
      <a className="google-form-link" href={configuredUrl} rel="noreferrer" target="_blank">
        Having trouble with the form? Open it in a new tab.
      </a>
    </div>
  );
}
