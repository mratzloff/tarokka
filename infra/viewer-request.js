// CloudFront runs this for every request, before it looks for the file. `pnpm preview` runs it too.
// CloudFront finds the function by its name, and it does not allow `export`.

// The addresses that the app handles itself, in src/components/App/App.tsx.
const PAGES = ['/dm', '/dm/'];

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- CloudFront calls it.
function handler(event) {
    const request = event.request;
    const host = request.headers.host.value;

    if (host.startsWith('www.')) {
        return {
            headers: {location: {value: `https://${host.slice(4)}${request.uri}`}},
            statusCode: 301,
            statusDescription: 'Moved Permanently',
        };
    }

    if (PAGES.includes(request.uri)) {
        request.uri = '/index.html';
    }
    return request;
}
