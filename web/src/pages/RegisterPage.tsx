import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { registerSchema, type RegisterInput } from "@dnd-manager/shared";
import { useRegister } from "../features/auth/hooks";
import { AuthLayout, AuthField } from "../components/AuthLayout";
import { ArrowRight } from "lucide";
import { Icon } from "../components/ui/Icon";
import { Button } from "../components/ui/Button";
import { toErrorMessage, useToast } from "../components/ui/Toast";

export function RegisterPage() {
  const register = useRegister();
  const navigate = useNavigate();
  const toast = useToast();
  const {
    register: registerField,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterInput>({ resolver: zodResolver(registerSchema) });

  function onSubmit(values: RegisterInput) {
    register.mutate(values, {
      onSuccess: () => navigate("/", { replace: true }),
      onError: (err) => toast.error(toErrorMessage(err, "No se pudo crear la cuenta.")),
    });
  }

  return (
    <AuthLayout signup>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <AuthField
          label="Correo electrónico"
          autoComplete="email"
          placeholder="tu@ejemplo.com"
          type="email"
          error={errors.email?.message}
          {...registerField("email")}
        />
        <AuthField
          label="Nombre de usuario"
          autoComplete="username"
          placeholder="Tu nombre en la mesa"
          type="text"
          error={errors.username?.message}
          {...registerField("username")}
        />
        <AuthField
          label="Contraseña"
          type="password"
          autoComplete="new-password"
          placeholder="Mínimo 8 caracteres"
          error={errors.password?.message}
          {...registerField("password")}
        />

        <Button
          type="submit"
          isLoading={register.isPending}
          loadingText="Creando..."
          className="w-full"
        >
          Crear cuenta
          <Icon icon={ArrowRight} size={19} />
        </Button>
      </form>
    </AuthLayout>
  );
}
