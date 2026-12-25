// Whether it is a colour as a colour field gives it ("#d81b60").
export const isColor = (value: string | undefined): value is string => /^#[0-9a-f]{6}$/.test(value ?? '');
