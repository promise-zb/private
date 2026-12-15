//! 公式语法：比较、拼接、加减、乘除、乘方，以及函数和单元格。

use excel_model::CellRef;

#[derive(Clone, Debug, PartialEq)]
pub(crate) enum Expr {
    Number(f64),
    Text(String),
    Bool(bool),
    Name(String),
    Cell(Addr),
    Range(Addr, Addr),
    Call(String, Vec<Expr>),
    Unary(Unary, Box<Expr>),
    Binary(Binary, Box<Expr>, Box<Expr>),
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct Addr {
    pub(crate) sheet: Option<String>,
    pub(crate) column: u32,
    pub(crate) row: u32,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Binary {
    Add,
    Sub,
    Mul,
    Div,
    Pow,
    Concat,
    Eq,
    Ne,
    Lt,
    Gt,
    Le,
    Ge,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Unary {
    Neg,
    Pos,
    Percent,
}

pub(crate) fn parse_formula(source: &str) -> Result<Expr, ()> {
    let source = source.trim();
    let source = source.strip_prefix('=').unwrap_or(source).trim();
    let mut parser = Parser { source, index: 0 };
    let expr = parser.parse_compare()?;
    parser.skip();
    if parser.index != parser.source.len() {
        return Err(());
    }
    Ok(expr)
}

struct Parser<'a> {
    source: &'a str,
    index: usize,
}

impl<'a> Parser<'a> {
    fn parse_compare(&mut self) -> Result<Expr, ()> {
        let mut left = self.parse_concat()?;
        loop {
            self.skip();
            let op = if self.eat("<>") {
                Binary::Ne
            } else if self.eat("<=") {
                Binary::Le
            } else if self.eat(">=") {
                Binary::Ge
            } else if self.eat("=") {
                Binary::Eq
            } else if self.eat("<") {
                Binary::Lt
            } else if self.eat(">") {
                Binary::Gt
            } else {
                break;
            };
            let right = self.parse_concat()?;
            left = Expr::Binary(op, Box::new(left), Box::new(right));
        }
        Ok(left)
    }

    fn parse_concat(&mut self) -> Result<Expr, ()> {
        let mut left = self.parse_add()?;
        while self.eat("&") {
            let right = self.parse_add()?;
            left = Expr::Binary(Binary::Concat, Box::new(left), Box::new(right));
        }
        Ok(left)
    }

    fn parse_add(&mut self) -> Result<Expr, ()> {
        let mut left = self.parse_product()?;
        loop {
            let op = if self.eat("+") {
                Binary::Add
            } else if self.eat("-") {
                Binary::Sub
            } else {
                break;
            };
            let right = self.parse_product()?;
            left = Expr::Binary(op, Box::new(left), Box::new(right));
        }
        Ok(left)
    }

    fn parse_product(&mut self) -> Result<Expr, ()> {
        let mut left = self.parse_power()?;
        loop {
            let op = if self.eat("*") {
                Binary::Mul
            } else if self.eat("/") {
                Binary::Div
            } else {
                break;
            };
            let right = self.parse_power()?;
            left = Expr::Binary(op, Box::new(left), Box::new(right));
        }
        Ok(left)
    }

    fn parse_power(&mut self) -> Result<Expr, ()> {
        let left = self.parse_unary()?;
        if self.eat("^") {
            let right = self.parse_power()?;
            Ok(Expr::Binary(Binary::Pow, Box::new(left), Box::new(right)))
        } else {
            Ok(left)
        }
    }

    fn parse_unary(&mut self) -> Result<Expr, ()> {
        if self.eat("+") {
            return Ok(Expr::Unary(Unary::Pos, Box::new(self.parse_unary()?)));
        }
        if self.eat("-") {
            return Ok(Expr::Unary(Unary::Neg, Box::new(self.parse_unary()?)));
        }
        let mut expr = self.parse_atom()?;
        while self.eat("%") {
            expr = Expr::Unary(Unary::Percent, Box::new(expr));
        }
        Ok(expr)
    }

    fn parse_atom(&mut self) -> Result<Expr, ()> {
        self.skip();
        if self.eat("(") {
            let expr = self.parse_compare()?;
            self.skip();
            if !self.eat(")") {
                return Err(());
            }
            return Ok(expr);
        }
        if self.peek() == Some('"') {
            return self.parse_text();
        }
        if self.starts_number() {
            return self.parse_number();
        }
        if self.peek() == Some('\'') {
            let sheet = self.parse_quoted()?;
            self.skip();
            if !self.eat("!") {
                return Err(());
            }
            return self.parse_cell_or_range(Some(sheet));
        }
        if self.starts_name() {
            return self.parse_name_or_ref();
        }
        Err(())
    }

    fn parse_name_or_ref(&mut self) -> Result<Expr, ()> {
        let ident = self.read_ident();
        if !ident.contains('$') && self.eat("!") {
            return self.parse_cell_or_range(Some(ident));
        }
        if self.eat("(") {
            let args = self.parse_args()?;
            return Ok(Expr::Call(ident, args));
        }
        if ident.eq_ignore_ascii_case("TRUE") {
            return Ok(Expr::Bool(true));
        }
        if ident.eq_ignore_ascii_case("FALSE") {
            return Ok(Expr::Bool(false));
        }
        if let Some(addr) = addr_of(&ident, None) {
            self.skip();
            if self.eat(":") {
                let end = self.read_ident();
                let end = addr_of(&end, addr.sheet.clone()).ok_or(())?;
                return Ok(Expr::Range(addr, end));
            }
            return Ok(Expr::Cell(addr));
        }
        Ok(Expr::Name(ident))
    }

    fn parse_cell_or_range(&mut self, sheet: Option<String>) -> Result<Expr, ()> {
        let ident = self.read_ident();
        let start = addr_of(&ident, sheet.clone()).ok_or(())?;
        self.skip();
        if self.eat(":") {
            let ident = self.read_ident();
            let end = addr_of(&ident, sheet).ok_or(())?;
            return Ok(Expr::Range(start, end));
        }
        Ok(Expr::Cell(start))
    }

    fn parse_args(&mut self) -> Result<Vec<Expr>, ()> {
        self.skip();
        if self.eat(")") {
            return Ok(Vec::new());
        }
        let mut args = Vec::new();
        loop {
            args.push(self.parse_compare()?);
            self.skip();
            if self.eat(",") || self.eat(";") || self.eat("，") {
                continue;
            }
            if self.eat(")") {
                return Ok(args);
            }
            return Err(());
        }
    }

    fn parse_text(&mut self) -> Result<Expr, ()> {
        self.bump();
        let mut text = String::new();
        while let Some(ch) = self.peek() {
            self.bump();
            if ch == '"' {
                if self.peek() == Some('"') {
                    self.bump();
                    text.push('"');
                } else {
                    return Ok(Expr::Text(text));
                }
            } else {
                text.push(ch);
            }
        }
        Err(())
    }

    fn parse_quoted(&mut self) -> Result<String, ()> {
        self.bump();
        let mut text = String::new();
        while let Some(ch) = self.peek() {
            self.bump();
            if ch == '\'' {
                if self.peek() == Some('\'') {
                    self.bump();
                    text.push('\'');
                } else {
                    return Ok(text);
                }
            } else {
                text.push(ch);
            }
        }
        Err(())
    }

    fn parse_number(&mut self) -> Result<Expr, ()> {
        let start = self.index;
        self.consume_digits();
        if self.peek() == Some('.') {
            self.bump();
            self.consume_digits();
        }
        if matches!(self.peek(), Some('e') | Some('E')) {
            let saved = self.index;
            self.bump();
            if matches!(self.peek(), Some('+') | Some('-')) {
                self.bump();
            }
            let digits = self.index;
            self.consume_digits();
            if self.index == digits {
                self.index = saved;
            }
        }
        let text = &self.source[start..self.index];
        let number: f64 = text.parse().map_err(|_| ())?;
        if number.is_finite() {
            Ok(Expr::Number(number))
        } else {
            Err(())
        }
    }

    fn consume_digits(&mut self) {
        while self.peek().is_some_and(|ch| ch.is_ascii_digit()) {
            self.bump();
        }
    }

    fn starts_number(&self) -> bool {
        let rest = &self.source[self.index..];
        let mut chars = rest.chars();
        match chars.next() {
            Some(ch) if ch.is_ascii_digit() => true,
            Some('.') => chars.next().is_some_and(|ch| ch.is_ascii_digit()),
            _ => false,
        }
    }

    fn starts_name(&self) -> bool {
        self.peek()
            .is_some_and(|ch| ch.is_alphanumeric() || ch == '_' || ch == '$')
    }

    fn read_ident(&mut self) -> String {
        let start = self.index;
        while self
            .peek()
            .is_some_and(|ch| ch.is_alphanumeric() || ch == '_' || ch == '.' || ch == '$')
        {
            self.bump();
        }
        self.source[start..self.index].to_string()
    }

    fn eat(&mut self, token: &str) -> bool {
        self.skip();
        if self.source[self.index..].starts_with(token) {
            self.index += token.len();
            true
        } else {
            false
        }
    }

    fn skip(&mut self) {
        while self.peek().is_some_and(|ch| ch.is_whitespace()) {
            self.bump();
        }
    }

    fn peek(&self) -> Option<char> {
        self.source[self.index..].chars().next()
    }

    fn bump(&mut self) {
        if let Some(ch) = self.peek() {
            self.index += ch.len_utf8();
        }
    }
}

fn addr_of(text: &str, sheet: Option<String>) -> Option<Addr> {
    let at = CellRef::from_a1(text)?;
    Some(Addr {
        sheet,
        column: at.column,
        row: at.row,
    })
}
