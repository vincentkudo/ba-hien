export function normalizeSearch(value) {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
}

function tokens(value) {
  return normalizeSearch(value).match(/[\p{L}\p{N}]+/gu) || [];
}

function editDistance(first, second) {
  let twoBack;
  let previous = Array.from({ length: second.length + 1 }, (_, index) => index);
  for (let row = 1; row <= first.length; row++) {
    const current = [row];
    for (let column = 1; column <= second.length; column++) {
      current[column] = Math.min(
        previous[column] + 1,
        current[column - 1] + 1,
        previous[column - 1] + Number(first[row - 1] !== second[column - 1]),
      );
      if (row > 1 && column > 1 && first[row - 1] === second[column - 2] && first[row - 2] === second[column - 1]) {
        current[column] = Math.min(current[column], twoBack[column - 2] + 1);
      }
    }
    twoBack = previous;
    previous = current;
  }
  return previous[second.length];
}

export function matchesMedia(text, query) {
  const words = tokens(text);
  return tokens(query).every((term) => {
    const tolerance = term.length >= 7 ? 2 : (term.length >= 4 ? 1 : 0);
    return words.some((word) => word.includes(term) || (
      tolerance > 0 && Math.abs(word.length - term.length) <= tolerance && editDistance(word, term) <= tolerance
    ));
  });
}
