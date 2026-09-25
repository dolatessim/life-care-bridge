export const isValidNif = (value: string): boolean => {
  const n = value.replace(/\s/g, "");
  if (!/^[125689]\d{8}$/.test(n)) return false;
  let sum = 0;
  for (let i = 0; i < 8; i++) sum += Number(n[i]) * (9 - i);
  const check = 11 - (sum % 11);
  return (check >= 10 ? 0 : check) === Number(n[8]);
};

export const PT_DISTRICTS = [
  "Aveiro", "Beja", "Braga", "Bragança", "Castelo Branco", "Coimbra", "Évora", "Faro", "Guarda", "Leiria",
  "Lisboa", "Portalegre", "Porto", "Santarém", "Setúbal", "Viana do Castelo", "Vila Real", "Viseu", "Açores", "Madeira",
];

export const PT_INSURERS = ["Médis", "Multicare", "AdvanceCare", "ADSE", "SAMS", "Allianz", "Fidelidade", "Ageas", "Future Healthcare"];

export const LICENSE_BODIES = [
  "Ordem dos Médicos", "Ordem dos Psicólogos Portugueses", "Ordem dos Nutricionistas", "Ordem dos Fisioterapeutas",
  "Ordem dos Enfermeiros", "ACSS (Terapeutas)", "Outro",
];
