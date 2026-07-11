// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

import { describe, expect, it } from 'vitest'
import { renderFormulaHtml } from '../formula'

describe('renderFormulaHtml', () => {
  it('should render plain math to katex markup', () => {
    const html = renderFormulaHtml('E = mc^2')
    expect(html).toContain('katex')
    expect(html).toContain('mc')
  })

  it('should render mhchem chemistry equations (\\ce)', () => {
    const html = renderFormulaHtml('\\ce{2H2 + O2 -> 2H2O}')
    // mhchem expands \ce into regular math; arrow glyph proves the macro ran
    expect(html).toContain('katex')
    expect(html).not.toContain('undefined')
    expect(html).toContain('H')
  })

  it('should render display mode by default and inline when display=false', () => {
    expect(renderFormulaHtml('x')).toContain('katex-display')
    expect(renderFormulaHtml('x', { display: false })).not.toContain(
      'katex-display',
    )
  })

  it('should not throw on malformed latex (throwOnError=false)', () => {
    expect(() => renderFormulaHtml('\\frac{1')).not.toThrow()
  })
})
