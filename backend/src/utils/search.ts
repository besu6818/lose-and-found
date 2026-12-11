const SYNONYMS: Record<string, string[]> = {
    bag: ['backpack', 'sack', 'luggage'],
    backpack: ['bag', 'sack'],
    sack: ['bag', 'backpack'],
    phone: ['mobile', 'cellphone', 'smartphone'],
    mobile: ['phone', 'cellphone'],
    laptop: ['computer', 'notebook'],
    computer: ['laptop'],
    umbrella: ['parasol', 'rain'],
    wallet: ['purse'],
    purse: ['wallet'],
    key: ['keys'],
    keys: ['key'],
    glasses: ['spectacles', 'eyeglasses'],
    spectacles: ['glasses', 'eyeglasses'],
    eyeglasses: ['glasses'],
    id: ['card', 'badge'],
    badge: ['id', 'card'],
    bottle: ['flask', 'water'],
    flask: ['bottle'],
    charger: ['adapter', 'cable'],
    adapter: ['charger'],
    book: ['notebook', 'textbook'],
    notebook: ['book', 'laptop'],
    jacket: ['coat'],
    coat: ['jacket'],
    shoes: ['sneakers', 'boots'],
    sneakers: ['shoes'],
    watch: ['wristwatch'],
    wristwatch: ['watch'],
};

/** Expands a free-text query with common synonyms so Mongo text search stays forgiving. */
export function expandSearchTerms(input: string): string {
    const tokens = (input.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter(
        (token) => token.length > 1
    );
    const expanded = new Set<string>(tokens);
    for (const token of tokens) {
        for (const synonym of SYNONYMS[token] ?? []) expanded.add(synonym);
    }
    return [...expanded].join(' ');
}
