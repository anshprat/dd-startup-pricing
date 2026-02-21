/**
 * Datadog Startup Pricing Calculator – Content Script
 *
 * Scans the billing/usage page for product rows, reads usage values,
 * and overlays estimated monthly costs using DD_PRICING from pricing.js.
 */

(function () {
  "use strict";

  const BADGE_CLASS = "dd-price-badge";
  const BANNER_ID = "dd-pricing-banner";
  const SCAN_INTERVAL_MS = 3000;

  /* ── helpers ── */

  function parseUsageNumber(text) {
    if (!text) return null;
    // Remove commas, whitespace, and unit suffixes; keep the number
    const cleaned = text.replace(/,/g, "").trim();
    // Match numbers that may have decimals and optional K/M/B/T suffixes
    const match = cleaned.match(/([\d.]+)\s*([KMBT])?/i);
    if (!match) return null;
    let num = parseFloat(match[1]);
    if (isNaN(num)) return null;
    const suffix = (match[2] || "").toUpperCase();
    const multipliers = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 };
    if (multipliers[suffix]) num *= multipliers[suffix];
    return num;
  }

  function formatCurrency(amount) {
    if (amount >= 1000) {
      return "$" + amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    if (amount >= 1) {
      return "$" + amount.toFixed(2);
    }
    if (amount > 0) {
      return "$" + amount.toFixed(4);
    }
    return "$0.00";
  }

  /**
   * Build a lookup: lowercased label → pricing entry key
   */
  function buildLabelIndex() {
    const index = {};
    for (const [key, entry] of Object.entries(DD_PRICING)) {
      for (const label of entry.pageLabels) {
        index[label.toLowerCase()] = key;
      }
    }
    return index;
  }

  const labelIndex = buildLabelIndex();

  /**
   * Try to match text content against known product labels.
   * Returns the pricing key or null.
   */
  function matchProduct(text) {
    if (!text) return null;
    const normalized = text.trim().toLowerCase();
    // Exact match first
    if (labelIndex[normalized]) return labelIndex[normalized];
    // Substring match – check if text contains a known label
    for (const [label, key] of Object.entries(labelIndex)) {
      if (normalized.includes(label)) return key;
    }
    return null;
  }

  /* ── DOM scanning ── */

  /**
   * Strategy 1: Look for table rows where columns contain product name + usage.
   * The Datadog billing page renders usage in a table-like layout.
   */
  function scanTableRows() {
    const results = {};

    // Try actual <table> rows
    document.querySelectorAll("table tr, [role='row']").forEach((row) => {
      const cells = row.querySelectorAll("td, [role='cell'], [role='gridcell']");
      if (cells.length < 2) return;

      const nameText = cells[0]?.textContent;
      const key = matchProduct(nameText);
      if (!key) return;

      // Look for usage value in remaining cells
      for (let i = 1; i < cells.length; i++) {
        const usage = parseUsageNumber(cells[i]?.textContent);
        if (usage !== null) {
          results[key] = { usage, element: cells[i], nameElement: cells[0] };
          break;
        }
      }
    });

    return results;
  }

  /**
   * Strategy 2: Walk all text nodes looking for product labels, then search
   * nearby siblings / parents for numeric values.
   */
  function scanFreeformDOM() {
    const results = {};
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_ELEMENT,
      {
        acceptNode(node) {
          // Skip our own injected elements
          if (
            node.classList?.contains(BADGE_CLASS) ||
            node.id === BANNER_ID
          ) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        },
      }
    );

    while (walker.nextNode()) {
      const el = walker.currentNode;
      const text = el.textContent?.trim();
      if (!text || text.length > 200) continue; // skip large containers

      // Only check leaf-ish elements (no deeply nested children with matching text)
      const directText = getDirectText(el);
      if (!directText) continue;

      const key = matchProduct(directText);
      if (!key || results[key]) continue;

      // Found a label – now hunt for the usage number nearby
      const usageInfo = findNearbyUsage(el);
      if (usageInfo) {
        results[key] = {
          usage: usageInfo.usage,
          element: usageInfo.element,
          nameElement: el,
        };
      }
    }

    return results;
  }

  /**
   * Get text directly owned by this element (not from deep children).
   */
  function getDirectText(el) {
    let text = "";
    for (const child of el.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        text += child.textContent;
      }
    }
    // If no direct text, and this is a leaf element, use textContent
    if (!text.trim() && el.children.length === 0) {
      text = el.textContent || "";
    }
    return text.trim();
  }

  /**
   * Search siblings, parent's siblings, and nearby elements for a number.
   */
  function findNearbyUsage(labelEl) {
    const candidates = [];

    // Check next siblings
    let sibling = labelEl.nextElementSibling;
    for (let i = 0; i < 5 && sibling; i++) {
      candidates.push(sibling);
      sibling = sibling.nextElementSibling;
    }

    // Check parent's next siblings
    const parent = labelEl.parentElement;
    if (parent) {
      sibling = parent.nextElementSibling;
      for (let i = 0; i < 5 && sibling; i++) {
        candidates.push(sibling);
        sibling = sibling.nextElementSibling;
      }
      // Also check within the parent for other children after this one
      const idx = Array.from(parent.children).indexOf(labelEl);
      for (let i = idx + 1; i < parent.children.length && i < idx + 5; i++) {
        candidates.push(parent.children[i]);
      }
    }

    // Check grandparent level too
    const grandparent = parent?.parentElement;
    if (grandparent) {
      sibling = grandparent.nextElementSibling;
      for (let i = 0; i < 3 && sibling; i++) {
        candidates.push(sibling);
        sibling = sibling.nextElementSibling;
      }
    }

    for (const candidate of candidates) {
      if (candidate.classList?.contains(BADGE_CLASS)) continue;
      if (candidate.id === BANNER_ID) continue;

      // Check the candidate and its children for numbers
      const numEls = [candidate, ...candidate.querySelectorAll("*")];
      for (const numEl of numEls) {
        if (numEl.classList?.contains(BADGE_CLASS)) continue;
        const text = numEl.textContent?.trim();
        if (!text) continue;
        const usage = parseUsageNumber(text);
        if (usage !== null) {
          return { usage, element: numEl };
        }
      }
    }

    return null;
  }

  /* ── Badge injection ── */

  function injectBadge(element, cost, pricingEntry) {
    // Remove existing badge if present
    const existing = element.parentElement?.querySelector(`.${BADGE_CLASS}`);
    if (existing) existing.remove();

    const badge = document.createElement("span");
    badge.className = BADGE_CLASS + (cost === 0 ? ` ${BADGE_CLASS}--zero` : "");
    badge.innerHTML = `≈ ${formatCurrency(cost)} <span class="${BADGE_CLASS}__rate">(${pricingEntry.unit})</span>`;
    badge.title = `$${pricingEntry.price} ${pricingEntry.unit}`;

    // Insert after the element
    if (element.nextSibling) {
      element.parentElement.insertBefore(badge, element.nextSibling);
    } else {
      element.parentElement.appendChild(badge);
    }
  }

  /* ── Summary banner ── */

  function renderBanner(costBreakdown) {
    let banner = document.getElementById(BANNER_ID);
    if (!banner) {
      banner = document.createElement("div");
      banner.id = BANNER_ID;
      document.body.appendChild(banner);
    }

    const totalCost = Object.values(costBreakdown).reduce((s, v) => s + v.cost, 0);
    const sorted = Object.entries(costBreakdown).sort((a, b) => b[1].cost - a[1].cost);

    const rows = sorted
      .map(([key, { cost, usage, entry }]) => {
        const zeroClass = cost === 0 ? ' class="dd-banner__row--zero"' : "";
        return `<tr${zeroClass}>
          <td>${entry.pageLabels[0]}</td>
          <td>${typeof usage === "number" ? usage.toLocaleString() : usage}</td>
          <td>${formatCurrency(cost)}</td>
        </tr>`;
      })
      .join("");

    const isCollapsed = banner.classList.contains("collapsed");

    banner.innerHTML = `
      <div class="dd-banner__header" id="dd-banner-header">
        <span>
          <span class="dd-banner__title">Est. Monthly Cost</span>
          <span class="dd-banner__total">${formatCurrency(totalCost)}</span>
        </span>
        <button class="dd-banner__toggle">${isCollapsed ? "▲" : "▼"}</button>
      </div>
      <div class="dd-banner__body">
        <table class="dd-banner__table">
          <thead><tr><th>Product</th><th>Usage</th><th>Cost</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <div class="dd-banner__footer">
        Prices: Datadog on-demand rates · datadoghq.com/pricing
      </div>
    `;

    // Toggle collapse
    banner.querySelector("#dd-banner-header").addEventListener("click", () => {
      banner.classList.toggle("collapsed");
      const btn = banner.querySelector(".dd-banner__toggle");
      btn.textContent = banner.classList.contains("collapsed") ? "▲" : "▼";
    });
  }

  /* ── Main scan loop ── */

  function runScan() {
    // Merge results from both strategies
    const tableResults = scanTableRows();
    const freeformResults = scanFreeformDOM();
    const allResults = { ...freeformResults, ...tableResults }; // table wins on conflicts

    const costBreakdown = {};

    for (const [key, { usage, element, nameElement }] of Object.entries(allResults)) {
      const entry = DD_PRICING[key];
      if (!entry) continue;

      const effectiveUsage = usage / entry.per;
      const cost = effectiveUsage * entry.price;

      costBreakdown[key] = { cost, usage, entry };

      // Inject inline badge near the usage value
      injectBadge(element, cost, entry);
    }

    // Also show entries with $0 for products we know about but weren't found on the page
    // (only in the banner, not as inline badges)

    if (Object.keys(costBreakdown).length > 0) {
      renderBanner(costBreakdown);
    }
  }

  /* ── Initialization ── */

  // Initial scan after a short delay for SPA rendering
  setTimeout(runScan, 2000);

  // Re-scan periodically to catch SPA navigation and lazy-loaded sections
  setInterval(runScan, SCAN_INTERVAL_MS);

  // Also observe DOM mutations for faster reaction
  const observer = new MutationObserver(() => {
    // Debounce
    clearTimeout(observer._timeout);
    observer._timeout = setTimeout(runScan, 1000);
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
  });

  console.log(
    "[DD Pricing Calculator] Extension loaded. Scanning billing page..."
  );
})();
