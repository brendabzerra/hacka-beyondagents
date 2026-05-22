-- PAC-01 — seed de demonstração
--
-- Gera 30 pacientes para o município de São Paulo (codigo_ibge 3550308),
-- distribuídos entre as 3 unidades cadastradas em HOSP-01, com consultas
-- e interações WhatsApp para alimentar a tela de Gestão de Pacientes.

do $$
declare
  v_mun_id uuid;
  v_unidades uuid[];
  v_unidade_pick uuid;
  v_unidade_nome text;
  v_paciente_id uuid;
  v_cpf text;
  v_nome text;
  v_telefone text;
  v_status_wa text;
  v_appt_count int;
  v_appt_status text;
  v_appt_date date;
  v_wa_count int;
  v_wa_status text;
  v_specialty text;
  v_specialties text[] := array[
    'Clínica Geral','Pediatria','Cardiologia','Dermatologia',
    'Oftalmologia','Ginecologia','Ortopedia','Odontologia'
  ];
  v_first_names text[] := array[
    'Ana','Bruno','Carlos','Daniela','Eduardo','Fernanda','Gabriel','Helena',
    'Igor','Joana','Kleber','Larissa','Mariana','Nicolas','Olívia','Paulo',
    'Quésia','Rafael','Sofia','Thiago','Úrsula','Vinícius','Wesley','Xavier',
    'Yara','Zélia'
  ];
  v_last_names text[] := array[
    'Silva','Souza','Oliveira','Pereira','Santos','Lima','Costa','Almeida',
    'Ferreira','Ribeiro'
  ];
  i int;
  j int;
begin
  select id into v_mun_id
    from public.municipios where codigo_ibge = '3550308';

  if v_mun_id is null then
    raise notice 'Município SP (3550308) não encontrado — pulando seed.';
    return;
  end if;

  select array_agg(id order by nome) into v_unidades
    from public.unidades_saude where municipio_id = v_mun_id;

  if (select count(*) from public.pacientes where municipio_id = v_mun_id) > 0 then
    raise notice 'Pacientes já existem para SP — abortando seed.';
    return;
  end if;

  for i in 1..30 loop
    v_unidade_pick := v_unidades[1 + (i % array_length(v_unidades, 1))];
    select nome into v_unidade_nome from public.unidades_saude where id = v_unidade_pick;

    v_cpf := lpad((floor(random()*99999999998) + 1)::bigint::text, 11, '0');
    v_nome := v_first_names[1 + (i % array_length(v_first_names, 1))] || ' '
           || v_last_names[1 + (i % array_length(v_last_names, 1))] || ' '
           || v_last_names[1 + ((i+3) % array_length(v_last_names, 1))];

    if i % 7 = 0 then
      v_telefone := null;
      v_status_wa := 'sem_numero';
    elsif i % 11 = 0 then
      v_telefone := '+5511' || lpad((floor(random()*999999999))::int::text, 9, '0');
      v_status_wa := 'invalido';
    elsif i % 13 = 0 then
      v_telefone := '+5511' || lpad((floor(random()*999999999))::int::text, 9, '0');
      v_status_wa := 'falha';
    else
      v_telefone := '+5511' || lpad((floor(random()*999999999))::int::text, 9, '0');
      v_status_wa := 'ativo';
    end if;

    insert into public.pacientes
      (municipio_id, unidade_id, cpf_hash, nome_completo,
       telefone_whatsapp, whatsapp_status)
    values (
      v_mun_id, v_unidade_pick,
      encode(digest(v_cpf, 'sha256'), 'hex'),
      v_nome, v_telefone, v_status_wa
    )
    returning id into v_paciente_id;

    v_appt_count := 4 + (i % 7);
    for j in 1..v_appt_count loop
      v_specialty := v_specialties[1 + ((i + j) % array_length(v_specialties, 1))];
      v_appt_date := current_date - (floor(random() * 180))::int;
      if i % 3 = 0 then
        v_appt_status := case (j % 4)
          when 0 then 'compareceu'
          when 1 then 'faltou'
          when 2 then 'faltou'
          else 'faltou'
        end;
      else
        v_appt_status := case (j % 5)
          when 0 then 'faltou'
          when 1 then 'cancelada'
          when 2 then 'confirmada'
          else 'compareceu'
        end;
      end if;
      insert into public.consultas
        (paciente_id, unidade_id, especialidade, data_consulta, status)
      values (v_paciente_id, v_unidade_pick, v_specialty, v_appt_date, v_appt_status);
    end loop;

    v_wa_count := 3 + (i % 6);
    for j in 1..v_wa_count loop
      if v_status_wa in ('falha', 'invalido') and j = v_wa_count then
        v_wa_status := 'falha';
      else
        v_wa_status := case (j % 4)
          when 0 then 'enviado'
          when 1 then 'entregue'
          when 2 then 'lido'
          else 'entregue'
        end;
      end if;
      insert into public.interacoes_whatsapp
        (paciente_id, mensagem, enviado_em, delivery_status, erro_descricao)
      values (
        v_paciente_id,
        'Olá! Você tem uma consulta agendada na ' || v_unidade_nome ||
          '. Responda CONFIRMO para confirmar.',
        now() - (j * interval '7 days'),
        v_wa_status,
        case when v_wa_status = 'falha' then 'Número fora de serviço' else null end
      );
    end loop;
  end loop;
end $$;
