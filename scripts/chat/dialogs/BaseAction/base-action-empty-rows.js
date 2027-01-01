/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

// An empty list is the viewport filter's doing only if switching it off would list rows; rows that
// another filter removes too would stay missing, and telling the GM to switch it off would mislead.
export async function viewportEmptiedRows(app, rows, listRows) {
  if (rows.length || !app.filterByDetection) return false;

  app.filterByDetection = false;
  try {
    return (await listRows()).length > 0;
  } finally {
    app.filterByDetection = true;
  }
}
