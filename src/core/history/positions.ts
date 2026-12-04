// Each saved chat's messages and their places in it (message id -> pos, see planMessageWrites), as last written or
// loaded. Memory only.
export const positions = new Map<string, Map<string, number>>();
