"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  Plus,
  X,
  UserPlus,
  Eye,
  EyeOff,
  KeyRound,
  Copy,
  Check,
} from "lucide-react";
import { PageActions, brandButton } from "@/components/ui/PageActions";

import { useCategoryExamples } from "@/lib/category-examples";
import type { TeamMember } from "./TeamList";
import { PhotoField } from "./PhotoField";

interface TeamHeaderProps {
  onMemberCreated: (member: TeamMember) => void;
}

const STAFF_TYPES = [
  {
    cashier: true,
    title: "Operador de caixa",
    description: "Entra no painel com uma palavra-passe gerada ao cadastrar.",
  },
  {
    cashier: false,
    title: "Funcionário normal",
    description: "Só confirma o e-mail. Não tem palavra-passe nem login.",
  },
];

export default function TeamHeader({ onMemberCreated }: TeamHeaderProps) {
  const [open, setOpen] = useState(false);
  const examples = useCategoryExamples();

  
  // DADOS DO PROFISSIONAL
  

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [photo, setPhoto] = useState("");
  // Sem escolha feita à partida: o dono tem de dizer que tipo de funcionário é.
  const [cashier, setCashier] = useState<boolean | null>(null);

  
  // CREDENCIAIS CRIADAS
  //
  // Estas informações existem somente na memória do frontend
  // depois que o cadastro é concluído.
  

  const [createdEmail, setCreatedEmail] = useState("");

  const [createdPassword, setCreatedPassword] = useState("");

  const [createdId, setCreatedId] = useState("");

  // O e-mail do operador de caixa só segue ao concluir. Verdadeiro se a API já o enviou ao
  // criar a conta (uma versão anterior dela): não se pede outro.
  const [verificationSent, setVerificationSent] = useState(false);

  const [showCreatedPassword, setShowCreatedPassword] = useState(true);

  const [passwordCopied, setPasswordCopied] = useState(false);

  
  // ESTADOS


  const [loading, setLoading] = useState(false);

  const [error, setError] = useState("");

  const [success, setSuccess] = useState("");

  
  // RESET


  function resetForm() {
    setName("");
    setEmail("");
    setPhone("");
    setSpecialty("");
    setPhoto("");
    setCashier(null);




    setCreatedEmail("");
    setCreatedPassword("");
    setCreatedId("");
    setVerificationSent(false);

    setShowCreatedPassword(true);
    setPasswordCopied(false);

    setError("");
    setSuccess("");
  }


  // FECHAR MODAL


  function closeModal() {
    if (loading) return;

    setOpen(false);
    resetForm();
  }


  // CONCLUIR O CADASTRO DO OPERADOR DE CAIXA
  //
  // Só agora, com a palavra-passe já vista, segue o e-mail com o código. Fechar no X também
  // conclui: a conta já existe e sem o código o funcionário não conseguiria entrar.


  async function finishCreation() {
    if (loading) return;

    if (!verificationSent) {
      setLoading(true);

      try {
        const response = await fetch(`/api/professionals/${createdId}/resend-verification`, { method: "POST", keepalive: true });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        toast.success("Enviámos o e-mail de verificação ao funcionário. Depois de confirmar o código, ele já pode entrar.", { duration: 8000 });
      } catch (error) {
        console.error("Erro ao enviar o e-mail de verificação:", error);
        toast.error("Não foi possível enviar o e-mail de verificação. Use «Reenviar verificação» no menu do profissional: ele só consegue entrar depois de confirmar o e-mail com o código recebido.", { duration: 10000 });
      } finally {
        setLoading(false);
      }
    }

    setOpen(false);
    resetForm();
  }

  
  // COPIAR SENHA


  async function copyCreatedPassword() {
    if (!createdPassword) {
      return;
    }

    try {
      await navigator.clipboard.writeText(createdPassword);

      setPasswordCopied(true);

      setTimeout(() => {
        setPasswordCopied(false);
      }, 2000);
    } catch (error) {
      console.error("Erro ao copiar senha:", error);

      setError("Não foi possível copiar a senha.");
    }
  }


  // SUBMIT
  

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSuccess("");
    setCreatedEmail("");
    setCreatedPassword("");
    setPasswordCopied(false);

    const cleanName = name.trim();

    const cleanEmail = email.trim().toLowerCase();

    const cleanPhone = phone.trim();

    const cleanSpecialty = specialty.trim();

    
    // VALIDAR NOME
  

    if (!cleanName) {
      setError("Digite o nome do profissional.");
      return;
    }

    // VALIDAR EMAIL
    


    if (!cleanEmail) {
      setError("Digite o email do profissional.");
      return;
    }

    // VALIDAR TELEFONE
    


    if (!cleanPhone) {
      setError("Digite o telefone do profissional.");
      return;
    }

    
    // VALIDAR ESPECIALIDADE
    


    if (!cleanSpecialty) {
      setError("Digite a especialidade do profissional.");
      return;
    }

    // VALIDAR EMAIL
    


    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(cleanEmail)) {
      setError("Digite um email válido.");
      return;
    }

    // VALIDAR TIPO

    if (cashier === null) {
      setError("Escolha o tipo de funcionário: operador de caixa ou funcionário normal.");
      return;
    }

    // ENVIAR PARA API
    


    try {
      setLoading(true);

      const response = await fetch("/api/professionals", {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          name: cleanName,

          email: cleanEmail,

          phone: cleanPhone,

          specialty: cleanSpecialty,

          photo,
          cashier,
        }),
      });

      const data = await response.json();

      // ERRO DA API
    


      if (!response.ok) {
        throw new Error(
          data?.error || "Não foi possível cadastrar o profissional.",
        );
      }

      // PROFISSIONAL CRIADO
    


      const professional = data?.professional;

      if (!professional) {
        throw new Error("A API não retornou os dados do profissional.");
      }

      // NORMALIZAR PROFISSIONAL
    


      const member: TeamMember = {
        id: String(professional.id ?? ""),

        name: String(professional.name ?? ""),

        email: String(professional.email ?? ""),

        phone: String(professional.phone ?? ""),

        specialty: String(professional.specialty ?? ""),

        photo: typeof professional.photo === "string" ? professional.photo : null,

        active: professional.active === true,

        emailVerified: professional.emailVerified === true,

        cashier: professional.cashier !== false,

        businessId: String(professional.businessId ?? ""),

        createdAt: String(professional.createdAt ?? ""),

        updatedAt: String(professional.updatedAt ?? ""),
      };

      // ATUALIZAR LISTA
    


      onMemberCreated(member);

      // VERIFICAR SE O ACESSO FOI CRIADO
    


      const temporaryPassword =
        typeof data?.temporaryPassword === "string"
          ? data.temporaryPassword
          : "";

      // ACESSO CRIADO
    


      if (data?.accessCreated === true && temporaryPassword) {
        // Guardar somente no estado do frontend.

        setCreatedEmail(cleanEmail);

        setCreatedPassword(temporaryPassword);

        setCreatedId(member.id);

        setVerificationSent(data?.verificationEmailSent === true);

        setShowCreatedPassword(true);

        setPasswordCopied(false);

        setSuccess("Funcionário cadastrado com sucesso.");

        // LIMPAR FORMULÁRIO
        //
        // Não limpamos as credenciais criadas.
        // Elas precisam continuar visíveis.
    


        setName("");
        setEmail("");
        setPhone("");
        setSpecialty("");




        // IMPORTANTE:
        // Não fechar o modal.
        return;
      }

      // CADASTRO SEM ACESSO
    


      if (data?.verificationEmailSent === false) {
        toast.error("O funcionário foi cadastrado, mas não foi possível enviar o código. Use «Reenviar verificação» no menu do profissional.", { duration: 10000 });
      } else {
        toast.success("Funcionário cadastrado. Enviámos um código para o e-mail dele: basta confirmá-lo para a conta ficar verificada.", { duration: 8000 });
      }

      setOpen(false);
      resetForm();
    } catch (error) {
      console.error("Erro ao cadastrar profissional:", error);

      setError(
        error instanceof Error
          ? error.message
          : "Erro ao cadastrar profissional.",
      );
    } finally {
      setLoading(false);
    }
  }

  // RENDER
    


  return (
    <>
      {/* 
          HEADER
       */}

      <PageActions>
          <button
            type="button"
            onClick={() => {
              resetForm();
              setOpen(true);
            }}
            className={brandButton}
          >
            <Plus size={20} />
            Novo profissional
          </button>
      </PageActions>

      {/* 
          MODAL
       */}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
          <div className="flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
            {/* 
                HEADER DO MODAL
             */}

            <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-5 py-3">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50">
                  {createdPassword ? (
                    <KeyRound size={22} className="text-blue-600" />
                  ) : (
                    <UserPlus size={22} className="text-blue-600" />
                  )}
                </div>

                <div>
                  <h2 className="text-lg font-bold text-gray-950">
                    {createdPassword
                      ? "Funcionário cadastrado"
                      : "Novo profissional"}
                  </h2>

                  <p className="text-xs text-gray-500">
                    {createdPassword
                      ? "As credenciais de acesso estão prontas."
                      : "Preencha todos os campos."}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={createdPassword ? finishCreation : closeModal}
                className="rounded-xl p-2 text-gray-500 transition hover:bg-gray-100 disabled:opacity-50"
                aria-label="Fechar"
              >
                <X size={22} />
              </button>
            </div>

            {/* 
                FORMULÁRIO
             */}

            {!createdPassword && (
              <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
                {/* ERRO: fora da zona que rola, para se ver sempre */}

                {error && (
                  <div className="mx-5 mt-3 shrink-0 rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
                    {error}
                  </div>
                )}

                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4">

                {/* SUCESSO */}

                {success && (
                  <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm font-medium text-emerald-700">
                    {success}
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                {/* 
                    NOME
                 */}

                <div>
                  <label className="mb-1 block text-sm font-semibold text-gray-700">
                    Nome
                  </label>

                  <input
                    type="text"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Nome completo"
                    disabled={loading}
                    autoComplete="name"
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-base outline-none transition sm:text-sm focus:border-blue-500 disabled:bg-gray-100"
                  />
                </div>

                {/* 
                    EMAIL
                 */}

                <div>
                  <label className="mb-1 block text-sm font-semibold text-gray-700">
                    Email
                  </label>

                  <input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="profissional@email.com"
                    disabled={loading}
                    autoComplete="email"
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-base outline-none transition sm:text-sm focus:border-blue-500 disabled:bg-gray-100"
                  />
                </div>

                {/* 
                    TELEFONE
                 */}

                <div>
                  <label className="mb-1 block text-sm font-semibold text-gray-700">
                    Telefone
                  </label>

                  <input
                    type="tel"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    placeholder="+244 9XX XXX XXX"
                    disabled={loading}
                    autoComplete="tel"
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-base outline-none transition sm:text-sm focus:border-blue-500 disabled:bg-gray-100"
                  />
                </div>

                {/* 
                    ESPECIALIDADE
                 */}

                <div>
                  <label className="mb-1 block text-sm font-semibold text-gray-700">
                    Especialidade
                  </label>

                  <input
                    type="text"
                    value={specialty}
                    onChange={(event) => setSpecialty(event.target.value)}
                    placeholder={examples.specialty}
                    disabled={loading}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-base outline-none transition sm:text-sm focus:border-blue-500 disabled:bg-gray-100"
                  />
                </div>

                </div>

                {/* FOTO */}

                <PhotoField value={photo} onChange={setPhoto} disabled={loading} />

                {/* TIPO DE FUNCIONÁRIO */}

                <fieldset disabled={loading}>
                  <legend className="mb-1 block text-sm font-semibold text-gray-700">
                    Tipo de funcionário
                  </legend>

                  <div className="grid gap-2 sm:grid-cols-2">
                    {STAFF_TYPES.map((type) => (
                      <label
                        key={type.title}
                        className={`flex cursor-pointer items-start gap-2 rounded-xl border p-3 transition ${
                          cashier === type.cashier ? "border-blue-500 bg-blue-50" : "border-gray-200 bg-white hover:bg-gray-50"
                        }`}
                      >
                        <input
                          type="radio"
                          name="staff-type"
                          checked={cashier === type.cashier}
                          onChange={() => setCashier(type.cashier)}
                          className="mt-0.5 h-4 w-4 shrink-0 accent-blue-600"
                        />

                        <span>
                          <span className="block text-sm font-semibold text-gray-800">{type.title}</span>
                          <span className="mt-0.5 block text-xs leading-4 text-gray-500">{type.description}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                </div>

                {/* 
                    BOTÕES
                 */}

                <div className="flex shrink-0 justify-end gap-3 border-t border-gray-100 px-5 py-3">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={closeModal}
                    className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
                  >
                    Cancelar
                  </button>

                  <button
                    type="submit"
                    disabled={loading}
                    className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {loading ? "A cadastrar..." : "Cadastrar profissional"}
                  </button>
                </div>
              </form>
            )}

            {/* 
                TELA DE CREDENCIAIS
             */}

            {createdPassword && (
              <div className="min-h-0 overflow-y-auto p-5">
                {/* SUCESSO */}

                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100">
                      <Check size={22} className="text-emerald-600" />
                    </div>

                    <div>
                      <h3 className="font-bold text-emerald-900">
                        Funcionário cadastrado com sucesso!
                      </h3>

                      <p className="mt-1 text-sm leading-5 text-emerald-700">
                        A conta foi criada com o perfil de funcionário.
                      </p>
                    </div>
                  </div>
                </div>

                {/* 
                    CREDENCIAIS
                 */}

                <div className="mt-3 rounded-2xl border border-gray-200 bg-gray-50 p-4">
                  <div className="mb-3">
                    <p className="text-xs font-bold uppercase tracking-wide text-gray-500">
                      Credenciais de acesso
                    </p>

                    <p className="mt-1 text-sm text-gray-500">
                      Entregue estas informações ao funcionário.
                    </p>
                  </div>

                  {/* EMAIL */}

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-gray-500">
                      EMAIL
                    </label>

                    <div className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-900">
                      {createdEmail}
                    </div>
                  </div>

                  {/* SENHA */}

                  <div className="mt-4">
                    <label className="mb-2 block text-xs font-semibold text-gray-500">
                      PALAVRA-PASSE INICIAL
                    </label>

                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <input
                          type={showCreatedPassword ? "text" : "password"}
                          value={createdPassword}
                          readOnly
                          className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 pr-12 font-mono text-sm font-semibold text-gray-900 outline-none"
                        />

                        <button
                          type="button"
                          onClick={() =>
                            setShowCreatedPassword((current) => !current)
                          }
                          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
                          aria-label={
                            showCreatedPassword
                              ? "Ocultar senha"
                              : "Mostrar senha"
                          }
                        >
                          {showCreatedPassword ? (
                            <EyeOff size={20} />
                          ) : (
                            <Eye size={20} />
                          )}
                        </button>
                      </div>

                      {/* COPIAR */}

                      <button
                        type="button"
                        onClick={copyCreatedPassword}
                        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-100"
                      >
                        {passwordCopied ? (
                          <>
                            <Check size={19} className="text-emerald-600" />
                            Copiado
                          </>
                        ) : (
                          <>
                            <Copy size={19} />
                            Copiar
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* 
                    AVISO
                 */}

                {/* VERIFICAÇÃO DO E-MAIL */}

                <div className="mt-3 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs leading-5 text-blue-800">
                  {verificationSent
                    ? "Enviámos um e-mail de verificação ao funcionário. Ele só consegue entrar depois de confirmar o e-mail com o código recebido."
                    : "O e-mail de verificação só é enviado ao funcionário quando carregar em «Concluir». Depois de confirmar o código, ele é levado para o login e entra com este e-mail e esta palavra-passe."}
                </div>

                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <p className="text-xs leading-5 text-amber-800">
                    <strong>Importante:</strong> esta é a palavra-passe definida
                    para este funcionário. Guarde-a ou entregue-a ao funcionário
                    agora. Por segurança, ela não será mostrada novamente depois
                    que fechar esta janela.
                  </p>
                </div>

                {/* 
                    CONCLUIR
                 */}

                <div className="mt-4 flex justify-end border-t border-gray-100 pt-3">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={finishCreation}
                    className="rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {loading ? "A enviar..." : "Concluir"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
