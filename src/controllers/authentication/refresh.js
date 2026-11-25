// import jwt from 'jsonwebtoken'
import jwt from 'jsonwebtoken'
import generateAccessToken from '../../helpers/authenticationHelpers/generateAccessToken.js'
import RefreshToken from '../../models/refreshToken.js'
import cookieBase from '../../helpers/authenticationHelpers/cookieOptions.js'





const refreshAuthentication = async (req, res) => {
    try {

        const token = req.cookies.refreshToken

        if (!token) {
            return res.status(406).json({ msg: 'No refresh Unauthorized' })
        }

        const refreshTokenData = await RefreshToken.findOne({ refreshToken: token })

        if (!refreshTokenData) {
            return res.status(404).json({ msg: 'This user is restricted' })
        }

        let decoded

        try {

            decoded = jwt.verify(token, process.env.REFRESH_TOKEN_SECRET)

        } catch (err) {

            return res.status(406).json({ msg: 'Unauthorized' })

        }

        const accessToken = generateAccessToken({ id: decoded.id })
        res.cookie('accessToken', accessToken, { ...cookieBase, maxAge: 15 * 60 * 1000 })

        return res.status(200).json({ status: true, msg: 'Token refreshed' })

    } catch (error) {

        console.log('Error in refresh', error.message)
        return res.status(500).json({ error: 'Internal Server Error' })

    }

}

export default refreshAuthentication

