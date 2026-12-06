-- Add Previous Sem Answers category to public.material_category_type enum
alter type public.material_category_type add value if not exists 'prev_answers';
