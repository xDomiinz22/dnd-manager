import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, type LoginInput } from "@dnd-manager/shared";
import { useLogin } from "../features/auth/hooks";
import { AuthLayout, AuthField } from "../components/AuthLayout";
import { ArrowRight } from "lucide";
import { Icon } from "../components/ui/Icon";
import { Button } from "../components/ui/Button";
import { toErrorMessage, useToast } from "../components/ui/Toast";

export function LoginPage() {
  const login = useLogin();
  const navigate = useNavigate();
  const toast = useToast();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  function onSubmit(values: LoginInput) {
    login.mutate(values, {
      onSuccess: () => navigate("/", { replace: true }),
      onError: (err) => toast.error(toErrorMessage(err, "No se pudo iniciar sesión.")),
    });
  }

  return (
    <AuthLayout>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <AuthField
          label="Correo electrónico"
          autoComplete="email"
          placeholder="tu@ejemplo.com"
          type="email"
          error={errors.email?.message}
          {...register("email")}
        />
        <AuthField
          label="Contraseña"
          type="password"
          autoComplete="current-password"
          placeholder="Tu contraseña"
          error={errors.password?.message}
          {...register("password")}
        />

        <Button
          type="submit"
          isLoading={login.isPending}
          loadingText="Entrando..."
          className="w-full"
        >
          Entrar
          <Icon icon={ArrowRight} size={19} />
        </Button>
      </form>
    </AuthLayout>
  );
}
